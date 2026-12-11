"""
Реєстр команд — відкладене виконання будь-якої функції в коді.

Будь-яку async-функцію можна зробити командою одним декоратором:

    class MyArgs(BaseModel):
        incubator_id: int

    @command("incubator.something", MyArgs)
    async def do_something(incubator_id: int): ...

У БД зберігається лише стабільне ім'я ("incubator.something") та аргументи.
Ім'я не залежить від того, де лежить функція і як вона називається,
тому рефакторинг коду не ламає вже збережені команди.
"""

import logging
from typing import Any, Awaitable, Callable

from pydantic import BaseModel

logger = logging.getLogger(__name__)

CommandFunc = Callable[..., Awaitable[Any]]

_REGISTRY: dict[str, tuple[CommandFunc, type[BaseModel] | None]] = {}


class UnknownCommandError(ValueError):
    pass


def command(name: str, args_schema: type[BaseModel] | None = None):
    """Реєструє async-функцію як команду з ім'ям `name`.

    `args_schema` — Pydantic-модель для перевірки аргументів (рекомендовано).
    """

    def decorator(func: CommandFunc) -> CommandFunc:
        if name in _REGISTRY:
            raise RuntimeError(f"Команда '{name}' вже зареєстрована")

        _REGISTRY[name] = (func, args_schema)
        return func

    return decorator


def _get(name: str) -> tuple[CommandFunc, type[BaseModel] | None]:
    try:
        return _REGISTRY[name]
    except KeyError:
        raise UnknownCommandError(f"Невідома команда: {name}") from None


def validate(name: str, arguments: dict | None) -> dict:
    """Перевіряє ім'я та аргументи під час СТВОРЕННЯ команди.

    Повертає аргументи в JSON-сумісному вигляді, готові до збереження в БД.
    Помилка виникає одразу, а не в день виконання.
    """
    _, schema = _get(name)
    arguments = arguments or {}

    if schema is None:
        return arguments

    return schema.model_validate(arguments).model_dump(
        mode="json",
        exclude_unset=True,
    )


async def execute(name: str, arguments: dict | None) -> Any:
    """Виконує команду за ім'ям."""
    func, schema = _get(name)
    arguments = arguments or {}

    if schema is not None:
        arguments = schema.model_validate(arguments).model_dump(
            exclude_unset=True,
        )

    return await func(**arguments)


def is_registered(name: str) -> bool:
    return name in _REGISTRY


def available() -> list[str]:
    """Список усіх зареєстрованих команд (наприклад, для адмінки)."""
    return sorted(_REGISTRY)
