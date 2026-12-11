import logging
import os

from core import app_state
from database.models.reminder import Reminder

logger = logging.getLogger(__name__)


def _admin_chat_id() -> int | None:
    value = os.getenv("ADMIN_CHAT_ID")
    return int(value) if value else None


async def notify_admin(bot_manager, text: str) -> None:
    """Надсилає службове повідомлення адміну через ГОЛОВНИЙ бот.

    Адмін не мусить бути підписаний на кожен клієнтський бот.
    Якщо ADMIN_CHAT_ID не задано — лише пишемо в лог.
    """
    chat_id = _admin_chat_id()

    if chat_id is None:
        return

    try:
        await bot_manager.main_bot.send_message(chat_id=chat_id, text=text[:4000])
    except Exception:
        logger.exception("Не вдалося надіслати повідомлення адміну")


async def deliver_reminder(
    bot_manager,
    reminder: Reminder,
    text: str,
) -> list[str]:
    """Надсилає нагадування і виконує його команди.

    Кожен крок має власний try/except: помилка в одному
    (наприклад, користувач заблокував бота) не зупиняє інші
    і не зупиняє цикл нагадувань.

    Повертає список помилок (порожній — усе успішно).
    """
    errors: list[str] = []

    # 1. Повідомлення користувачу
    bot = bot_manager.get_bot(reminder.bot_id)

    if bot is None:
        errors.append(f"бот {reminder.bot_id} не запущений")
    else:
        try:
            await bot.send_message(chat_id=reminder.user_id, text=text)
        except Exception as error:
            logger.warning(
                "Нагадування %s: не вдалося надіслати користувачу %s: %s",
                reminder.id, reminder.user_id, error,
            )
            errors.append(f"надсилання: {error}")

    # 2. Команди — виконуються навіть якщо повідомлення не дійшло,
    #    бо стан інкубатора має змінюватися за розкладом.
    for command_id in reminder.command_ids or []:
        try:
            await app_state.command_service.execute_command(command_id)
        except Exception as error:
            logger.exception(
                "Нагадування %s: команда %s не виконалась",
                reminder.id, command_id,
            )
            errors.append(f"команда {command_id}: {error}")

    if errors:
        await notify_admin(
            bot_manager,
            f"⚠️ Нагадування {reminder.id} "
            f"(бот {reminder.bot_id}, користувач {reminder.user_id}):\n"
            + "\n".join(errors),
        )

    return errors
