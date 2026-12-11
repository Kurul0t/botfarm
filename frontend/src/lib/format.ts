import type { IncubationParameters } from "../services/incubators";

const KYIV = "Europe/Kyiv";

/** 1 яйце, 2 яйця, 5 яєць */
export function eggsLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) return `${count} яйце`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} яйця`;
  }
  return `${count} яєць`;
}

/** 20.12 */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "—";

  return new Date(iso).toLocaleDateString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: KYIV,
  });
}

/** 20.12.2026 */
export function fullDate(value: string | Date | null | undefined): string {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: KYIV,
  });
}

function kyivDayKey(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: KYIV });
}

/** «сьогодні о 06:00», «завтра о 06:00», «18.12 о 06:00» */
export function whenLabel(iso: string | null | undefined): string {
  if (!iso) return "—";

  const date = new Date(iso);
  const time = date.toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: KYIV,
  });

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);

  if (kyivDayKey(date) === kyivDayKey(today)) return `сьогодні о ${time}`;
  if (kyivDayKey(date) === kyivDayKey(tomorrow)) return `завтра о ${time}`;

  return `${shortDate(iso)} о ${time}`;
}

/** «Четвер, 11 грудня» */
export function todayLabel(): string {
  const text = new Date().toLocaleDateString("uk-UA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: KYIV,
  });

  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function greeting(): string {
  const hour = Number(
    new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      hour12: false,
      timeZone: KYIV,
    }),
  );

  if (hour < 5) return "Доброї ночі";
  if (hour < 12) return "Доброго ранку";
  if (hour < 18) return "Добрий день";
  return "Добрий вечір";
}

export function temperatureLabel(params?: IncubationParameters | null) {
  return params?.temperature != null ? `${params.temperature}°C` : null;
}

export function humidityLabel(params?: IncubationParameters | null) {
  const humidity = params?.humidity;

  if (!humidity || (humidity.min == null && humidity.max == null)) {
    return null;
  }

  if (humidity.min != null && humidity.max != null) {
    return `${humidity.min}–${humidity.max}%`;
  }

  return `${humidity.min ?? humidity.max}%`;
}

/** «37.8°C · вологість 55–65%» — короткий підсумок параметрів кроку. */
export function parametersSummary(params?: IncubationParameters | null) {
  const parts = [
    temperatureLabel(params),
    humidityLabel(params) && `вологість ${humidityLabel(params)}`,
  ].filter(Boolean);

  return parts.join(" · ");
}
