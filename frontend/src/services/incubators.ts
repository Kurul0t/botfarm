import { apiFetch } from "./api";

/* ==================================================
   TYPES
================================================== */

export type IncubatorState = "available" | "incubating" | "broken";

export type IncubatorType = "automatic" | "manual";

export interface IncubationParameters {
  temperature?: number | null;

  humidity?: {
    min: number | null;
    max: number | null;
  } | null;

  turning_interval?: number | null;
  ventilation_count?: number | null;
  ventilation_duration?: number | null;
}

export interface PlanStep {
  day: number;
  message: string;
  parameters: IncubationParameters;
  finish: boolean;
  /** Коли надійде нагадування (ISO, 06:00 за Києвом). */
  at: string | null;
}

export interface Incubator {
  id: number;
  device_code: string;
  company_id: number;
  number: number;

  device_type: IncubatorType;
  capacity: number | null;

  eggs_amount: number | null;
  activated_at: string | null;
  state: IncubatorState;
  instruction_id: number | null;
  instruction_title: string | null;

  /** Поточні рекомендовані параметри */
  parameters: IncubationParameters;

  /** Прогрес інкубації */
  duration_days: number | null;
  current_day: number | null;
  days_remaining: number | null;
  estimated_end_at: string | null;
  progress: number | null;

  /** План: день запуску = 0, як у нагадуваннях бота */
  instruction_day: number | null;
  steps: PlanStep[];
  today_steps: PlanStep[];
  next_step: PlanStep | null;
}

export interface Instruction {
  id: number;
  title: string;
  duration_days: number | null;
  steps_count: number;
  start_parameters: IncubationParameters;
  valid: boolean;
}

/* ==================================================
   REQUESTS
================================================== */

export function getIncubators(): Promise<Incubator[]> {
  return apiFetch<Incubator[]>(
    "/incubators/",
    {},
    "Не вдалося отримати інкубатори",
  );
}

export function getIncubator(id: number): Promise<Incubator> {
  return apiFetch<Incubator>(`/incubators/${id}`, {}, "Помилка API");
}

export function getInstructions(): Promise<Instruction[]> {
  return apiFetch<Instruction[]>(
    "/instructions/",
    {},
    "Не вдалося отримати інструкції",
  );
}

export function startIncubation(
  incubatorId: number,
  eggsAmount: number,
  instructionId: number,
): Promise<Incubator> {
  return apiFetch<Incubator>(
    `/incubators/${incubatorId}/start`,
    {
      method: "POST",
      body: JSON.stringify({
        eggs_amount: eggsAmount,
        instruction_id: instructionId,
      }),
    },
    "Не вдалося запустити інкубацію",
  );
}

export function sendIncubatorQr(id: number): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(
    `/incubators/${id}/send-qr`,
    { method: "POST" },
    "Помилка надсилання",
  );
}
