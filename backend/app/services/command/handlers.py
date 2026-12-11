"""
Команди, доступні для відкладеного виконання.

Щоб функція стала командою — додайте сюди обгортку з декоратором @command.
Цей модуль імпортується в main.py, тому всі команди реєструються під час старту.

ВАЖЛИВО: ім'я команди зберігається в БД. Не перейменовуйте наявні імена —
додавайте нові, а старі прибирайте лише після міграції даних.
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from core.commands import command
from database.models.incubator import IncubatorState


def _incubator_service():
    # Пізній імпорт — уникаємо циклічного імпорту з core.app_state
    from core import app_state

    return app_state.incubator_service


# ==================================================
# incubator.update_parameters
# ==================================================

class UpdateParametersArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    bot_id: int
    number: int
    parameters: dict


@command("incubator.update_parameters", UpdateParametersArgs)
async def update_parameters(bot_id: int, number: int, parameters: dict):
    await _incubator_service().update_parameters(
        bot_id=bot_id,
        number=number,
        parameters=parameters,
    )


# ==================================================
# incubator.update_info
# ==================================================

class IncubatorInfo(BaseModel):
    """Поля інкубатора, які дозволено змінювати командою.

    extra="forbid" не дає змінити, наприклад, company_id чи device_code.
    """

    model_config = ConfigDict(extra="forbid")

    state: IncubatorState | None = None
    eggs_amount: int | None = None
    instruction_id: int | None = None
    activated_at: datetime | None = None


class UpdateInfoArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    bot_id: int
    number: int
    incubators_info: IncubatorInfo


@command("incubator.update_info", UpdateInfoArgs)
async def update_info(bot_id: int, number: int, incubators_info: dict):
    info = {
        key: (value.value if isinstance(value, IncubatorState) else value)
        for key, value in incubators_info.items()
    }

    await _incubator_service().update_incubators_info(
        bot_id=bot_id,
        number=number,
        incubators_info=info,
    )


# ==================================================
# incubator.finish
# ==================================================

class FinishArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    bot_id: int
    number: int


@command("incubator.finish", FinishArgs)
async def finish_incubation(bot_id: int, number: int):
    await _incubator_service().update_incubators_info(
        bot_id=bot_id,
        number=number,
        incubators_info={
            "state": IncubatorState.AVAILABLE.value,
            "eggs_amount": 0,
        },
    )
