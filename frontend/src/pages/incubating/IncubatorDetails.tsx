import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock3, QrCode, Send } from "lucide-react";

import {
  getIncubator,
  sendIncubatorQr,
  type Incubator,
  type PlanStep,
} from "../../services/incubators";
import { showMessage } from "../../services/api";
import {
  BackButton,
  ErrorBlock,
  IncubatorBadge,
  LoadingBlock,
  SectionTitle,
} from "../../components/ui";
import {
  eggsLabel,
  fullDate,
  humidityLabel,
  parametersSummary,
  temperatureLabel,
  whenLabel,
} from "../../lib/format";

/* ==================================================
   ПРОГРЕС-КІЛЬЦЕ
================================================== */

function DayRing({ incubator }: { incubator: Incubator }) {
  const progress = Math.min(100, Math.max(0, incubator.progress ?? 0));

  return (
    <div
      className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full"
      style={{
        background: `conic-gradient(#1E5B45 0 ${progress}%, #EAE5DB ${progress}% 100%)`,
      }}
      role="img"
      aria-label={`Прогрес ${Math.round(progress)}%`}
    >
      <div className="flex h-[88px] w-[88px] flex-col items-center justify-center rounded-full bg-white">
        <span className="font-display text-[28px] font-extrabold leading-none">
          {incubator.instruction_day ?? 0}
        </span>
        <span className="text-xs text-muted">
          {incubator.duration_days ? `з ${incubator.duration_days} днів` : "день"}
        </span>
      </div>
    </div>
  );
}

/* ==================================================
   ПАРАМЕТРИ
================================================== */

function ParametersGrid({ incubator }: { incubator: Incubator }) {
  const params = incubator.parameters ?? {};

  const items: [string, string][] = [];
  const temperature = temperatureLabel(params);
  const humidity = humidityLabel(params);

  if (temperature) items.push(["Температура", temperature]);
  if (humidity) items.push(["Вологість", humidity]);
  if (params.turning_interval != null) {
    items.push(["Перевертання", `кожні ${params.turning_interval} год`]);
  }
  if (params.ventilation_count != null) {
    items.push([
      "Провітрювання",
      params.ventilation_duration != null
        ? `${params.ventilation_count} × ${params.ventilation_duration} хв`
        : `${params.ventilation_count} р/день`,
    ]);
  }

  if (!items.length) {
    return (
      <p className="m-0 rounded-[18px] bg-white p-4 text-sm text-muted">
        Параметри з'являться після першого нагадування з інструкції.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-[18px] bg-white p-3.5">
          <div className="text-xs text-muted">{label}</div>
          <div className="mt-1.5 font-display text-[22px] font-extrabold leading-tight">
            {value}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ==================================================
   ПЛАН
================================================== */

function isDone(step: PlanStep) {
  // День 0 надсилається одразу під час запуску
  return step.day === 0 || (step.at != null && new Date(step.at) <= new Date());
}

function Plan({ steps }: { steps: PlanStep[] }) {
  const nextIndex = steps.findIndex((step) => !isDone(step));

  return (
    <ol className="m-0 list-none rounded-[22px] bg-white px-4 py-1.5">
      {steps.map((step, index) => {
        const done = isDone(step);
        const next = index === nextIndex;
        const summary = parametersSummary(step.parameters);

        return (
          <li
            key={`${step.day}-${index}`}
            className={`flex gap-3 py-3 ${index ? "border-t border-line" : ""}`}
          >
            {done ? (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-leaf text-white">
                <Check size={14} strokeWidth={3} aria-hidden="true" />
              </span>
            ) : (
              <span
                className={`h-6 w-6 shrink-0 rounded-full bg-white ${
                  next ? "border-[3px] border-yolk" : "border-2 border-stroke"
                }`}
              />
            )}
            <span className={`text-sm ${done || next ? "text-ink" : "text-muted"}`}>
              <b className="text-ink">День {step.day}</b>
              {" · "}
              {step.message}
              {summary && <span className="text-muted"> ({summary})</span>}
              {step.finish && <span className="text-yolk-ink"> · завершення</span>}
              {next && <span className="text-yolk-ink"> — наступний</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ==================================================
   СТОРІНКА
================================================== */

export default function IncubatorDetails() {
  const { id } = useParams<{ id: string }>();
  const incubatorId = Number(id);
  const [sending, setSending] = useState(false);

  const { data: incubator, isLoading, error, refetch } = useQuery({
    queryKey: ["incubator", incubatorId],
    queryFn: () => getIncubator(incubatorId),
    enabled: Number.isInteger(incubatorId) && incubatorId > 0,
  });

  async function sendQr() {
    if (!incubator || sending) return;

    setSending(true);
    try {
      await sendIncubatorQr(incubator.id);
      showMessage("QR-етикетку надіслано в чат із ботом.");
    } catch (err) {
      showMessage(err instanceof Error ? err.message : "Не вдалося надіслати QR-код");
    } finally {
      setSending(false);
    }
  }

  if (isLoading) return <LoadingBlock text="Завантаження інкубатора…" />;

  if (error || !incubator) {
    return (
      <div className="flex flex-col gap-4">
        <BackButton to="/incubator" label="Назад до інкубаторів" />
        <ErrorBlock
          message={error instanceof Error ? error.message : "Інкубатор не знайдено"}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const incubating = incubator.state === "incubating";
  const next = incubator.next_step;

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between">
        <BackButton to="/incubator" label="Назад до інкубаторів" />
        <IncubatorBadge incubator={incubator} />
      </div>

      <h1 className="m-0 mt-4 font-display text-[28px] font-extrabold">
        Інкубатор №{incubator.number}
      </h1>
      <p className="m-0 mt-1 text-sm text-muted">
        {incubating && incubator.eggs_amount
          ? `${eggsLabel(incubator.eggs_amount)} · `
          : incubator.capacity
            ? `Місткість ${incubator.capacity} · `
            : ""}
        код {incubator.device_code}
      </p>

      {incubating ? (
        <>
          <section className="mt-5 flex items-center gap-[18px] rounded-3xl bg-white p-5">
            <DayRing incubator={incubator} />
            <dl className="m-0 flex flex-col gap-2.5 text-sm">
              <div>
                <dt className="text-xs text-muted">Інструкція</dt>
                <dd className="m-0 font-semibold">
                  {incubator.instruction_title ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Запущено</dt>
                <dd className="m-0">{fullDate(incubator.activated_at)}</dd>
              </div>
              {incubator.estimated_end_at && (
                <div>
                  <dt className="text-xs text-muted">Очікуваний вилуп</dt>
                  <dd className="m-0 font-semibold text-leaf">
                    {fullDate(incubator.estimated_end_at)}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {next && (
            <div className="mt-3 flex items-center gap-3 rounded-[18px] bg-yolk-soft px-4 py-3.5 text-sm text-yolk-deep">
              <Clock3 size={22} className="shrink-0 text-yolk-ink" aria-hidden="true" />
              <div>
                <b>
                  {whenLabel(next.at)} · день {next.day}
                </b>
                <br />
                {next.message}
              </div>
            </div>
          )}

          <SectionTitle>Параметри на сьогодні</SectionTitle>
          <ParametersGrid incubator={incubator} />

          {incubator.steps.length > 0 && (
            <>
              <SectionTitle>План інкубації</SectionTitle>
              <Plan steps={incubator.steps} />
            </>
          )}
        </>
      ) : (
        <section className="mt-5 rounded-3xl bg-white p-5 text-center">
          <p className="m-0 text-sm text-muted">
            {incubator.state === "broken"
              ? "Інкубатор позначено як несправний."
              : "Інкубатор вільний і готовий до закладки."}
          </p>
          {incubator.state === "available" && (
            <Link
              to={`/incubator/${incubator.id}/start`}
              className="mt-4 flex h-[52px] items-center justify-center rounded-2xl bg-leaf text-[15px] font-semibold text-white no-underline"
            >
              Запустити інкубацію
            </Link>
          )}
        </section>
      )}

      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => void sendQr()}
          disabled={sending}
          className="flex h-[52px] items-center justify-center gap-2 rounded-2xl border-[1.5px] border-stroke bg-transparent text-[15px] font-semibold text-ink disabled:opacity-60"
        >
          <Send size={18} aria-hidden="true" />
          {sending ? "Надсилаємо…" : "Надіслати QR-етикетку в Telegram"}
        </button>
        <Link
          to={`/incubator/${incubator.id}/qr`}
          className="flex h-11 items-center justify-center gap-2 text-sm font-semibold text-leaf no-underline"
        >
          <QrCode size={18} aria-hidden="true" />
          Переглянути QR-код
        </Link>
      </div>
    </div>
  );
}
