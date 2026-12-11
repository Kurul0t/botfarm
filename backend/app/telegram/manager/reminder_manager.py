"""
Менеджер нагадувань.

Джерело правди — таблиця reminders у БД, а не купа в пам'яті:
- нагадування не губляться після перезапуску;
- пропущені (поки сервер лежав) — виконуються після старту, а не видаляються;
- нове нагадування не потребує перезапуску циклу — достатньо wake().
"""

import asyncio
import logging
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from database.models.reminder import Reminder, ReminderStatus
from database.session import SessionLocal
from repositories.reminder_repository import ReminderRepository
from services.sender import remind_send

logger = logging.getLogger(__name__)

KYIV_TZ = ZoneInfo("Europe/Kyiv")

# Як часто перевіряти БД, навіть якщо найближче нагадування нескоро
POLL_INTERVAL = 60

# Якщо нагадування запізнилося більше ніж на стільки секунд —
# позначаємо в тексті, що воно пропущене
LATE_AFTER = 15 * 60


class ReminderManager:

    def __init__(self, bot_manager):
        self.bot_manager = bot_manager
        self.reminder_repository = ReminderRepository()
        self.task: asyncio.Task | None = None
        self._wake = asyncio.Event()

    # ---------------- керування циклом ----------------

    async def start(self):
        """Запускає цикл. Повторний виклик нічого не робить."""
        if self.task is not None and not self.task.done():
            logger.warning("ReminderManager вже запущений")
            return

        self.task = asyncio.create_task(self._loop(), name="reminder-loop")
        logger.info("Нагадувальник запущено")

    async def stop(self):
        if self.task is None:
            return

        self.task.cancel()

        try:
            await self.task
        except asyncio.CancelledError:
            pass

        self.task = None

    def wake(self):
        """Змушує цикл негайно перевірити БД."""
        self._wake.set()

    async def restart(self):
        # Залишено для сумісності: перезапуск більше не потрібен
        self.wake()

    # ---------------- додавання ----------------

    async def add_reminders(self, reminders: list[dict]):
        """Зберігає нагадування в БД (dict-и з build_reminders)."""
        if not reminders:
            return

        objects = [
            Reminder(
                send_at=item["send_at"],
                user_id=item["user_id"],
                bot_id=item["bot_id"],
                text=item["text"],
                command_ids=list(item.get("command_ids") or []),
                status=ReminderStatus.PENDING.value,
            )
            for item in reminders
        ]

        async with SessionLocal() as session:
            await self.reminder_repository.create_many(session, objects)

        self.wake()

    async def add_reminder(self, reminder: dict):
        await self.add_reminders([reminder])

    # ---------------- цикл ----------------

    async def _loop(self):
        while True:
            try:
                await self.process_due()
            except asyncio.CancelledError:
                raise
            except Exception:
                # Цикл не повинен падати ніколи
                logger.exception("Помилка в циклі нагадувань")

            try:
                timeout = await self._seconds_until_next()
            except Exception:
                logger.exception("Не вдалося визначити наступне нагадування")
                timeout = POLL_INTERVAL

            try:
                await asyncio.wait_for(self._wake.wait(), timeout=timeout)
            except asyncio.TimeoutError:
                pass

            self._wake.clear()

    async def _seconds_until_next(self) -> float:
        async with SessionLocal() as session:
            next_at = await self.reminder_repository.next_send_at(session)

        if next_at is None:
            return POLL_INTERVAL

        delay = (next_at - datetime.now(timezone.utc)).total_seconds()
        return min(POLL_INTERVAL, max(0.0, delay))

    async def process_due(self) -> int:
        """Обробляє всі нагадування, час яких настав. Повертає їх кількість."""
        processed = 0

        while True:
            async with SessionLocal() as session:
                now = datetime.now(timezone.utc)

                reminder = await self.reminder_repository.claim_next_due(
                    session,
                    now,
                )

                if reminder is None:
                    return processed

                text = reminder.text
                late = (now - reminder.send_at).total_seconds()

                if late > LATE_AFTER:
                    planned = reminder.send_at.astimezone(KYIV_TZ)
                    text = (
                        f"⏰ Пропущене нагадування "
                        f"(мало надійти {planned:%d.%m %H:%M})\n\n{text}"
                    )

                logger.info(
                    "Нагадування %s -> користувач %s, бот %s",
                    reminder.id, reminder.user_id, reminder.bot_id,
                )

                errors = await remind_send.deliver_reminder(
                    self.bot_manager,
                    reminder,
                    text,
                )

                # Повторно не виконуємо: команди могли вже частково
                # спрацювати. Помилки видно в полі error і в повідомленні адміну.
                reminder.attempts += 1
                reminder.sent_at = datetime.now(timezone.utc)
                reminder.status = (
                    ReminderStatus.FAILED.value
                    if errors
                    else ReminderStatus.SENT.value
                )
                reminder.error = "\n".join(errors) or None

                await session.commit()
                processed += 1
