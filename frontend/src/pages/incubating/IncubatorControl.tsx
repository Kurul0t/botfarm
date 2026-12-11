import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus, RefreshCw } from "lucide-react";

import { getIncubators, type Incubator } from "../../services/incubators";
import {
  ErrorBlock,
  IncubatorBadge,
  LoadingBlock,
  ProgressBar,
} from "../../components/ui";
import {
  eggsLabel,
  humidityLabel,
  shortDate,
  temperatureLabel,
} from "../../lib/format";

type Filter = "all" | "incubating" | "available";

function IncubatingCard({ incubator }: { incubator: Incubator }) {
  const soon =
    incubator.days_remaining != null && incubator.days_remaining <= 3;
  const temperature = temperatureLabel(incubator.parameters);
  const humidity = humidityLabel(incubator.parameters);

  return (
    <Link
      to={`/incubator/${incubator.id}`}
      className="flex flex-col gap-3.5 rounded-[22px] bg-white p-4 text-ink no-underline active:scale-[0.99] transition"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 font-display text-lg font-extrabold">
            Інкубатор №{incubator.number}
          </h2>
          <p className="m-0 mt-0.5 truncate text-[13px] text-muted">
            {eggsLabel(incubator.eggs_amount ?? 0)}
            {incubator.instruction_title
              ? ` · «${incubator.instruction_title}»`
              : ""}
          </p>
        </div>
        <IncubatorBadge incubator={incubator} />
      </div>

      {incubator.instruction_day != null && (
        <div>
          <div className="mb-2 flex justify-between text-[13px]">
            <span className="font-semibold">
              День {incubator.instruction_day}
              {incubator.duration_days ? ` з ${incubator.duration_days}` : ""}
            </span>
            {incubator.estimated_end_at && (
              <span className="text-muted">
                вилуп {shortDate(incubator.estimated_end_at)}
              </span>
            )}
          </div>
          {incubator.progress != null && (
            <ProgressBar
              value={incubator.progress}
              tone={soon ? "yolk" : "leaf"}
              label={`Прогрес інкубатора №${incubator.number}`}
            />
          )}
        </div>
      )}

      {(temperature || humidity) && (
        <div className="flex flex-wrap gap-2">
          {temperature && (
            <span className="rounded-[10px] bg-ground px-2.5 py-1.5 text-[13px]">
              <b>{temperature}</b>
            </span>
          )}
          {humidity && (
            <span className="rounded-[10px] bg-ground px-2.5 py-1.5 text-[13px]">
              <b>{humidity}</b> вологість
            </span>
          )}
        </div>
      )}
    </Link>
  );
}

function FreeCard({ incubator }: { incubator: Incubator }) {
  const broken = incubator.state === "broken";

  return (
    <div className="flex items-center justify-between gap-3 rounded-[22px] border-[1.5px] border-dashed border-stroke p-4">
      <Link
        to={`/incubator/${incubator.id}`}
        className="min-w-0 flex-1 text-ink no-underline"
      >
        <span className="block font-display text-lg font-extrabold">
          Інкубатор №{incubator.number}
        </span>
        <span className="mt-0.5 block text-[13px] text-muted">
          {broken ? "Несправний" : "Вільний"}
          {incubator.capacity ? ` · місткість ${incubator.capacity}` : ""}
        </span>
      </Link>
      {!broken && (
        <Link
          to={`/incubator/${incubator.id}/start`}
          className="flex h-11 shrink-0 items-center rounded-xl bg-yolk px-3.5 text-sm font-semibold text-ink no-underline"
        >
          Запустити
        </Link>
      )}
    </div>
  );
}

export default function IncubatorControl() {
  const [filter, setFilter] = useState<Filter>("all");

  const {
    data: incubators = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["incubators"],
    queryFn: getIncubators,
  });

  const counts = {
    all: incubators.length,
    incubating: incubators.filter((item) => item.state === "incubating").length,
    available: incubators.filter((item) => item.state === "available").length,
  };

  const visible = incubators
    .filter((item) => filter === "all" || item.state === filter)
    // Спершу активні, потім вільні та несправні
    .sort((a, b) => {
      const rank = (item: Incubator) =>
        item.state === "incubating" ? 0 : item.state === "available" ? 1 : 2;
      return rank(a) - rank(b) || a.number - b.number;
    });

  const filters: [Filter, string][] = [
    ["all", "Усі"],
    ["incubating", "Активні"],
    ["available", "Вільні"],
  ];

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="m-0 font-display text-[26px] font-extrabold">
          Інкубатори
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Оновити список"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white text-muted disabled:opacity-50"
          >
            <RefreshCw size={18} className={isFetching ? "animate-spin" : ""} />
          </button>
          <Link
            to="/start"
            className="flex h-11 items-center gap-1.5 rounded-[14px] bg-leaf px-4 text-sm font-semibold text-white no-underline"
          >
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            Запуск
          </Link>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Фільтр інкубаторів"
        className="mt-4 grid grid-cols-3 gap-1 rounded-[14px] bg-sand p-1"
      >
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`h-10 rounded-[10px] text-sm ${
              filter === value
                ? "bg-white font-semibold text-ink shadow-sm"
                : "font-medium text-muted"
            }`}
          >
            {label} · {counts[value]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {isLoading && <LoadingBlock text="Завантаження інкубаторів…" />}

        {error && (
          <ErrorBlock
            message={error instanceof Error ? error.message : "Помилка завантаження"}
            onRetry={() => void refetch()}
          />
        )}

        {visible.map((incubator) =>
          incubator.state === "incubating" ? (
            <IncubatingCard key={incubator.id} incubator={incubator} />
          ) : (
            <FreeCard key={incubator.id} incubator={incubator} />
          ),
        )}

        {!isLoading && !error && visible.length === 0 && (
          <p className="m-0 rounded-[22px] border-[1.5px] border-dashed border-stroke p-8 text-center text-sm text-muted">
            {filter === "available"
              ? "Вільних інкубаторів немає"
              : filter === "incubating"
                ? "Зараз нічого не інкубується"
                : "Інкубаторів поки немає"}
          </p>
        )}
      </div>
    </div>
  );
}
