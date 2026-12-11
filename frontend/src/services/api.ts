const RAW_API_URL = import.meta.env.VITE_API_URL as string | undefined;

if (!RAW_API_URL) {
  throw new Error("VITE_API_URL не налаштовано");
}

export const API_URL = RAW_API_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getTelegramInitData(): string {
  const initData = window.Telegram?.WebApp?.initData;

  if (!initData) {
    throw new ApiError(401, "Відкрийте застосунок через Telegram");
  }

  return initData;
}

/** Текст помилки з відповіді FastAPI: detail-рядок або загальне повідомлення. */
async function errorMessage(response: Response, fallback: string) {
  const data = await response.json().catch(() => null);

  if (data && typeof data.detail === "string") {
    return data.detail;
  }

  if (response.status === 422) {
    return "Перевірте введені дані";
  }

  return `${fallback} (${response.status})`;
}

/**
 * Запит до API з підписом Telegram.
 * Усі сторінки ходять сюди — одна адреса й одна обробка помилок.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  fallbackError = "Помилка сервера",
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Telegram-Init-Data", getTelegramInitData());

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}/api/v1${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await errorMessage(response, fallbackError),
    );
  }

  return response.json() as Promise<T>;
}

export function showMessage(message: string) {
  const tg = window.Telegram?.WebApp;

  if (tg?.showAlert) {
    tg.showAlert(message);
  } else {
    window.alert(message);
  }
}
