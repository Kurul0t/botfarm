"""
План інкубації для інтерфейсу: кроки інструкції, поточний день,
наступний і сьогоднішні кроки, прогрес.

Чисті функції без звернень до БД — викликаються для кожного інкубатора
в списку, тому не повинні робити окремих запитів.
"""

import json
from datetime import date, datetime, time, timedelta, timezone

from database.models.incubator import Incubator, IncubatorState
from services.reminder.reminder_service import KYIV_TZ, REMINDER_TIME


def parse_script(script) -> dict | None:
    """Розбирає instructions.script. Некоректний — None."""
    try:
        data = json.loads(script) if isinstance(script, str) else script
    except (TypeError, ValueError):
        return None

    if not isinstance(data, dict) or not isinstance(data.get("steps"), list):
        return None

    return data


def duration_of(data: dict | None) -> int | None:
    if not data:
        return None

    value = data.get("duration_days")

    if isinstance(value, int) and not isinstance(value, bool) and value > 0:
        return value

    return None


def _steps(data: dict, start_day: date | None) -> list[dict]:
    steps = []

    for raw in data.get("steps", []):
        if not isinstance(raw, dict):
            continue

        try:
            day = int(raw.get("day"))
        except (TypeError, ValueError):
            continue

        at = None
        if start_day is not None:
            at = datetime.combine(
                start_day + timedelta(days=day),
                REMINDER_TIME,
                tzinfo=KYIV_TZ,
            )

        steps.append({
            "day": day,
            "message": str(raw.get("message") or ""),
            "parameters": raw.get("parameters") or {},
            "finish": bool(raw.get("finish", False)),
            "at": at,
        })

    steps.sort(key=lambda step: step["day"])
    return steps


EMPTY_PLAN = {
    "duration_days": None,
    "current_day": None,
    "days_remaining": None,
    "estimated_end_at": None,
    "progress": None,
    "instruction_day": None,
    "steps": [],
    "today_steps": [],
    "next_step": None,
}


def build_plan(
    incubator: Incubator,
    script,
    now: datetime | None = None,
) -> dict:
    """Повертає поля прогресу і плану для IncubatorResponse."""
    plan = dict(EMPTY_PLAN)
    data = parse_script(script)

    if data is None:
        return plan

    incubating = (
        incubator.state == IncubatorState.INCUBATING.value
        and incubator.activated_at is not None
    )

    now = now or datetime.now(timezone.utc)
    start = None
    start_day = None

    if incubating:
        start = incubator.activated_at
        if start.tzinfo is None:
            start = start.replace(tzinfo=KYIV_TZ)
        start_day = start.astimezone(KYIV_TZ).date()

    steps = _steps(data, start_day)
    plan["steps"] = steps

    duration = duration_of(data)
    plan["duration_days"] = duration

    if not incubating:
        return plan

    # День за календарем (як у нагадуваннях): день запуску = 0
    today = now.astimezone(KYIV_TZ).date()
    instruction_day = max(0, (today - start_day).days)
    plan["instruction_day"] = instruction_day

    plan["today_steps"] = [s for s in steps if s["day"] == instruction_day]
    plan["next_step"] = next(
        (s for s in steps if s["day"] > instruction_day),
        None,
    )

    if duration:
        end = start + timedelta(days=duration)
        elapsed = max(0.0, (now - start).total_seconds())
        remaining = max(0.0, (end - now).total_seconds())

        plan["current_day"] = min(duration, max(1, int(elapsed // 86400) + 1))
        plan["days_remaining"] = int(-(-remaining // 86400)) if remaining else 0
        plan["estimated_end_at"] = end.astimezone(KYIV_TZ)
        plan["progress"] = round(min(100.0, elapsed / (duration * 86400) * 100), 2)

    return plan


def instruction_summary(instruction) -> dict:
    data = parse_script(instruction.script)
    steps = _steps(data, None) if data else []
    first = steps[0]["parameters"] if steps else {}

    return {
        "id": instruction.id,
        "title": instruction.title or "Інструкція",
        "duration_days": duration_of(data),
        "steps_count": len(steps),
        "start_parameters": first,
        "valid": data is not None and bool(steps),
    }
