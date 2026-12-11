"""clear stale incubation parameters

Раніше параметри (incubation_states) не скидалися після завершення
інкубації, тож нова закладка успадковувала значення попередньої.
Код тепер скидає їх при кожній зміні стану; ця міграція прибирає
залишки для інкубаторів, які зараз не інкубують.

Revision ID: b4d2f8a1c7e3
Revises: a7c3e1f09b21
Create Date: 2026-12-11 14:00:00
"""
from typing import Sequence, Union

from alembic import op


revision: str = "b4d2f8a1c7e3"
down_revision: Union[str, Sequence[str], None] = "a7c3e1f09b21"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        DELETE FROM incubation_states
        WHERE incubator_id IN (
            SELECT id FROM incubators WHERE state <> 'incubating'
        )
        """
    )


def downgrade() -> None:
    # Видалені параметри були застарілими — відновлювати нічого.
    pass
