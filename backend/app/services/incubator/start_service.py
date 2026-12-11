"""
Запуск інкубації з Mini App.

Те саме, що робить бот у /start_incubation, але в одній транзакції:
інкубатор переходить у стан incubating і нагадування зберігаються разом.
Якщо щось падає — не змінюється нічого (окрім службових записів commands).
"""

from datetime import datetime

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from core import app_state
from database.models.company import Employee
from database.models.incubator import Incubator, IncubatorState
from database.models.reminder import Reminder, ReminderStatus
from repositories.incubator_repository import IncubatorRepository
from repositories.instruction_repository import InstructionRepository
from repositories.telegram_bot_repository import TelegramBotRepository
from services.incubator.incubation_plan import parse_script
from services.reminder.reminder_service import KYIV_TZ, build_reminders


class StartIncubationError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


incubator_repository = IncubatorRepository()
instruction_repository = InstructionRepository()
bot_repository = TelegramBotRepository()


async def start_incubation(
    session: AsyncSession,
    employee: Employee,
    incubator_id: int,
    eggs_amount: int,
    instruction_id: int,
) -> Incubator:
    company_id = employee.company_id

    incubator = await incubator_repository.get_by_id(
        session=session,
        company_id=company_id,
        incubator_id=incubator_id,
    )
    if incubator is None:
        raise StartIncubationError(404, "Інкубатор не знайдено")

    if incubator.state != IncubatorState.AVAILABLE.value:
        raise StartIncubationError(409, "Інкубатор уже зайнятий")

    if incubator.capacity and eggs_amount > incubator.capacity:
        raise StartIncubationError(
            422,
            f"Інкубатор вміщує до {incubator.capacity} яєць",
        )

    instruction = await instruction_repository.get_instruction_by_id(
        session=session,
        id=instruction_id,
    )
    if instruction is None or instruction.company_id != company_id:
        raise StartIncubationError(404, "Інструкцію не знайдено")

    script = parse_script(instruction.script)
    if script is None or not script.get("steps"):
        raise StartIncubationError(422, "Інструкція містить помилку")

    bot = await bot_repository.get_by_company(
        session=session,
        company_id=company_id,
    )
    if bot is None:
        raise StartIncubationError(409, "Бота компанії не знайдено")

    # Атомарно займаємо інкубатор: якщо його щойно запустили
    # з бота чи іншого телефона — рядок не оновиться.
    result = await session.execute(
        update(Incubator)
        .where(
            Incubator.id == incubator.id,
            Incubator.company_id == company_id,
            Incubator.state == IncubatorState.AVAILABLE.value,
        )
        .values(
            state=IncubatorState.INCUBATING.value,
            eggs_amount=eggs_amount,
            instruction_id=instruction.id,
            activated_at=datetime.now(KYIV_TZ),
        )
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        await session.rollback()
        raise StartIncubationError(409, "Інкубатор уже зайнятий")

    # Нова інкубація починається без параметрів попередньої
    await incubator_repository.clear_parameters(session, incubator.id)

    try:
        reminders = await build_reminders(
            instruction=script,
            user_id=employee.user_id,
            bot_id=bot.tg_bot_id,
            number=incubator.number,
        )
    except (KeyError, TypeError, ValueError):
        await session.rollback()
        raise StartIncubationError(422, "Інструкція містить помилку")

    session.add_all([
        Reminder(
            send_at=item["send_at"],
            user_id=item["user_id"],
            bot_id=item["bot_id"],
            text=item["text"],
            command_ids=item["command_ids"],
            status=ReminderStatus.PENDING.value,
        )
        for item in reminders
    ])

    await session.commit()
    await session.refresh(incubator)

    # У процесі з ботами — розбудити нагадувальник одразу.
    # В окремому API-сервісі його немає: нагадування підхопить
    # процес ботів під час найближчої перевірки БД (до 1 хв).
    if app_state.reminder_manager is not None:
        app_state.reminder_manager.wake()

    return incubator
