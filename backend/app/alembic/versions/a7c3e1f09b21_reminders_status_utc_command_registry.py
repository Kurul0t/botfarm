"""reminders: UTC send_at, JSON command_ids, status; commands: registry names

- reminders.datetime (naive, київський час) -> reminders.send_at (timestamptz)
- reminders.command ("[12][13]")            -> reminders.command_ids ([12, 13])
- нові поля: status, attempts, sent_at, error
- commands.function_name: шляхи в коді -> імена з реєстру команд

Revision ID: a7c3e1f09b21
Revises: f1a6a65f4334
Create Date: 2026-12-11 11:00:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7c3e1f09b21"
down_revision: Union[str, Sequence[str], None] = "f1a6a65f4334"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# старий шлях у коді -> ім'я в реєстрі
COMMAND_RENAMES = {
    "app_state.incubator_service.update_parameters": "incubator.update_parameters",
    # Стара "фінішна" команда викликала update_state з аргументом
    # incubators_info (і тому падала з TypeError). За змістом це update_info.
    "app_state.incubator_service.update_state": "incubator.update_info",
    "app_state.incubator_service.update_incubators_info": "incubator.update_info",
}


def upgrade() -> None:
    # ---------- reminders.datetime -> send_at (timestamptz) ----------
    # Старий код трактував наївний час як київський — конвертуємо так само.
    op.execute(
        "ALTER TABLE reminders "
        "ALTER COLUMN datetime TYPE TIMESTAMP WITH TIME ZONE "
        "USING datetime AT TIME ZONE 'Europe/Kyiv'"
    )
    op.alter_column("reminders", "datetime", new_column_name="send_at")

    # ---------- reminders.command -> command_ids ----------
    op.add_column(
        "reminders",
        sa.Column(
            "command_ids",
            sa.JSON(),
            nullable=False,
            server_default=sa.text("'[]'::json"),
        ),
    )
    # "[12][13]" -> "12][13" -> "12,13" -> "[12,13]"
    op.execute(
        """
        UPDATE reminders
        SET command_ids = (
            '[' || replace(btrim(command, '[] '), '][', ',') || ']'
        )::json
        WHERE command IS NOT NULL
          AND btrim(command, '[] ') <> ''
        """
    )
    op.drop_column("reminders", "command")

    # ---------- статус доставки ----------
    op.add_column(
        "reminders",
        sa.Column(
            "status",
            sa.String(16),
            nullable=False,
            server_default="pending",
        ),
    )
    op.add_column(
        "reminders",
        sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "reminders",
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "reminders",
        sa.Column("error", sa.Text(), nullable=True),
    )
    op.create_index(
        "ix_reminders_status_send_at",
        "reminders",
        ["status", "send_at"],
    )

    # ---------- commands: імена з реєстру ----------
    commands = sa.table("commands", sa.column("function_name", sa.String))
    for old, new in COMMAND_RENAMES.items():
        op.execute(
            commands.update()
            .where(commands.c.function_name == old)
            .values(function_name=new)
        )


def downgrade() -> None:
    commands = sa.table("commands", sa.column("function_name", sa.String))
    op.execute(
        commands.update()
        .where(commands.c.function_name == "incubator.update_parameters")
        .values(function_name="app_state.incubator_service.update_parameters")
    )
    op.execute(
        commands.update()
        .where(commands.c.function_name == "incubator.update_info")
        .values(function_name="app_state.incubator_service.update_state")
    )

    op.drop_index("ix_reminders_status_send_at", table_name="reminders")
    op.drop_column("reminders", "error")
    op.drop_column("reminders", "sent_at")
    op.drop_column("reminders", "attempts")
    op.drop_column("reminders", "status")

    op.add_column("reminders", sa.Column("command", sa.Text(), nullable=True))
    # [12,13] -> "[12][13]"
    op.execute(
        """
        UPDATE reminders
        SET command = (
            SELECT string_agg('[' || value || ']', '' ORDER BY ordinality)
            FROM json_array_elements_text(command_ids) WITH ORDINALITY
        )
        """
    )
    op.drop_column("reminders", "command_ids")

    op.alter_column("reminders", "send_at", new_column_name="datetime")
    op.execute(
        "ALTER TABLE reminders "
        "ALTER COLUMN datetime TYPE TIMESTAMP WITHOUT TIME ZONE "
        "USING datetime AT TIME ZONE 'Europe/Kyiv'"
    )
