from core import commands
from database.models.command import Command
from database.session import SessionLocal
from repositories.command_repository import CommandRepository


class CommandService:

    def __init__(self):
        self.command_repository = CommandRepository()

    async def read_command(
        self,
        command_id: int,
    ) -> tuple[str | None, dict]:
        async with SessionLocal() as session:
            row = await self.command_repository.read_command(
                session=session,
                command_id=command_id,
            )

            if row is None:
                return None, {}

            name, arguments = row
            return name, arguments or {}

    async def create_command(
        self,
        function_name: str,
        arguments: dict,
        counter: int = 1,
    ) -> int:
        # Перевіряємо ім'я та аргументи ОДРАЗУ.
        # Невідома команда чи хибні аргументи -> ValueError тут,
        # а не через кілька днів, коли настане час виконання.
        arguments = commands.validate(function_name, arguments)

        async with SessionLocal() as session:
            command = Command(
                function_name=function_name,
                arguments=arguments,
                counter=counter,
            )

            return await self.command_repository.create_command(
                session=session,
                command=command,
            )

    async def execute_command(self, command_id: int):
        """Читає команду з БД і виконує її через реєстр."""
        name, arguments = await self.read_command(command_id)

        if name is None:
            raise LookupError(f"Команду {command_id} не знайдено в БД")

        return await commands.execute(name, arguments)
