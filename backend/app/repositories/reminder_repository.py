from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from database.models.reminder import Reminder, ReminderStatus


class ReminderRepository:

    async def create_many(
        self,
        session: AsyncSession,
        reminders: list[Reminder],
    ) -> list[Reminder]:
        session.add_all(reminders)
        await session.commit()
        return reminders

    async def claim_next_due(
        self,
        session: AsyncSession,
        now: datetime,
    ) -> Reminder | None:
        """Бере одне нагадування, час якого настав, і блокує рядок.

        SKIP LOCKED — якщо колись запустите кілька процесів,
        одне нагадування не буде оброблене двічі.
        Блокування тримається до commit() у викликаючому коді.
        """
        result = await session.execute(
            select(Reminder)
            .where(
                Reminder.status == ReminderStatus.PENDING.value,
                Reminder.send_at <= now,
            )
            .order_by(Reminder.send_at, Reminder.id)
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        return result.scalar_one_or_none()

    async def next_send_at(
        self,
        session: AsyncSession,
    ) -> datetime | None:
        result = await session.execute(
            select(func.min(Reminder.send_at)).where(
                Reminder.status == ReminderStatus.PENDING.value,
            )
        )
        return result.scalar_one_or_none()
