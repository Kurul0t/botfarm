"""
Бекап усіх таблиць схеми public у CSV-файли.

Запуск (з папки backend/app, з активованим venv):
    python backup_db.py

Відновлення однієї таблиці (лише якщо щось пішло не так!):
    python backup_db.py restore ПАПКА_БЕКАПУ ІМ'Я_ТАБЛИЦІ
"""

import asyncio
import os
import sys
from datetime import datetime
from pathlib import Path

import asyncpg
from dotenv import load_dotenv

load_dotenv()


def get_url() -> str:
    url = os.getenv("SERVER_DB")
    if not url:
        sys.exit("SERVER_DB не знайдено в .env")
    return url.replace("postgresql+asyncpg://", "postgresql://", 1)


async def backup():
    folder = Path.home() / "Documents" / f"botfarm-backup-{datetime.now():%Y-%m-%d_%H-%M}"
    folder.mkdir(parents=True, exist_ok=True)

    conn = await asyncpg.connect(get_url(), statement_cache_size=0)
    try:
        tables = await conn.fetch(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
        )
        print(f"Знайдено таблиць: {len(tables)}\n")

        for row in tables:
            name = row["tablename"]
            path = folder / f"{name}.csv"
            await conn.copy_from_table(
                name, schema_name="public", output=str(path), format="csv", header=True
            )
            count = await conn.fetchval(f'SELECT count(*) FROM public."{name}"')
            print(f"  {name:<20} {count:>6} рядків")

        # Структура таблиць — для довідки
        schema = await conn.fetch(
            """
            SELECT table_name, column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_schema = 'public'
            ORDER BY table_name, ordinal_position
            """
        )
        with open(folder / "_schema.txt", "w", encoding="utf-8") as f:
            for r in schema:
                f.write(f"{r['table_name']}.{r['column_name']}: {r['data_type']}"
                        f"{'' if r['is_nullable'] == 'YES' else ' NOT NULL'}\n")
    finally:
        await conn.close()

    print(f"\nГотово. Бекап збережено в:\n{folder}")


async def restore(folder: str, table: str):
    path = Path(folder) / f"{table}.csv"
    if not path.exists():
        sys.exit(f"Файл не знайдено: {path}")

    answer = input(f"УСІ поточні дані таблиці '{table}' буде замінено. Продовжити? (yes/no): ")
    if answer.strip().lower() != "yes":
        sys.exit("Скасовано")

    conn = await asyncpg.connect(get_url(), statement_cache_size=0)
    try:
        async with conn.transaction():
            await conn.execute(f'DELETE FROM public."{table}"')
            await conn.copy_to_table(
                table, schema_name="public", source=str(path), format="csv", header=True
            )
            # Оновлюємо лічильник id, щоб нові записи не конфліктували
            await conn.execute(
                f"""SELECT setval(pg_get_serial_sequence('public."{table}"', 'id'),
                       COALESCE((SELECT max(id) FROM public."{table}"), 1))"""
            )
        print(f"Таблицю {table} відновлено")
    finally:
        await conn.close()


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "restore":
        asyncio.run(restore(sys.argv[2], sys.argv[3]))
    else:
        asyncio.run(backup())