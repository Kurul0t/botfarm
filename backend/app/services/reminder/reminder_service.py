"""
Побудова нагадувань з інструкції інкубації.

Формат інструкції (instructions.script):

{
  "version": 1,
  "duration_days": 5,
  "steps": [
    {"day": 0, "message": "Розпочато інкубацію.",
     "parameters": {"temperature": 37.8, "humidity": {"min": 55, "max": 65}}},
    {"day": 2, "message": "Змініть температуру.", "parameters": {"temperature": 37.6}},
    {"day": 5, "message": "Інкубацію завершено.", "finish": true}
  ]
}
"""

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from core import app_state

KYIV_TZ = ZoneInfo("Europe/Kyiv")

# О котрій годині (за Києвом) надсилати щоденні нагадування
REMINDER_TIME = time(hour=6, minute=0)


def _send_at(start_day: date, day: int, now: datetime) -> datetime:
    """Час нагадування в UTC: день `day` від старту, 06:00 за Києвом."""
    local = datetime.combine(
        start_day + timedelta(days=day),
        REMINDER_TIME,
        tzinfo=KYIV_TZ,
    )

    # Якщо нагадування дня 0 вже "минуло" (запуск після 06:00) —
    # надсилаємо одразу, а не як пропущене.
    if local < now:
        local = now

    return local.astimezone(timezone.utc)


async def build_reminders(
    instruction: dict,
    user_id: int,
    bot_id: int,
    number: int,
    start: datetime | None = None,
) -> list[dict]:
    """Створює команди для кожного кроку і повертає список нагадувань.

    Кожне нагадування — dict з ключами:
    send_at (UTC), user_id, bot_id, text, command_ids.
    """
    now = datetime.now(KYIV_TZ)
    start_day = (start or now).astimezone(KYIV_TZ).date()

    reminders = []

    for step in instruction["steps"]:
        day = int(step["day"])
        message = step["message"]
        parameters = step.get("parameters") or {}

        text = (
            f"Система нагадування\n"
            f"інкубатор №{number}\n\n"
            f"Сьогодні {day} день, {message}"
        )

        command_ids: list[int] = []

        # 1. Оновлення рекомендованих параметрів
        if parameters:
            command_ids.append(
                await app_state.command_service.create_command(
                    function_name="incubator.update_parameters",
                    arguments={
                        "bot_id": bot_id,
                        "number": number,
                        "parameters": parameters,
                    },
                )
            )

        # 2. Завершення інкубації
        if step.get("finish", False):
            command_ids.append(
                await app_state.command_service.create_command(
                    function_name="incubator.finish",
                    arguments={
                        "bot_id": bot_id,
                        "number": number,
                    },
                )
            )

        reminders.append({
            "send_at": _send_at(start_day, day, now),
            "user_id": user_id,
            "bot_id": bot_id,
            "text": text,
            "command_ids": command_ids,
        })

    return reminders


# Стара назва — для сумісності з наявними імпортами
pererobka = build_reminders
