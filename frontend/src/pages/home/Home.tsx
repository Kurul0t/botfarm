import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Clock3, Egg, Plus, ScanLine } from "lucide-react";

import { getIncubators, type Incubator, type PlanStep } from "../../services/incubators";
import { Badge, ErrorBlock, LoadingBlock, SectionTitle } from "../../components/ui";
import { eggsLabel, greeting, todayLabel, whenLabel } from "../../lib/format";

type Task = { incubator: Incubator; step: PlanStep };

function incubatorsLabel(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "інкубатор";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "інкубатори";
  return "інкубаторів";
}

function TaskRow({ task, highlight }: { task: Task; highlight: boolean }) {
  const { incubator, step } = task;

  return (
    <Link
      to={`/incubator/${incubator.id}`}
      className="flex items-center gap-3 rounded-[18px] bg-white px-4 py-3.5 text-ink no-underline active:scale-[0.99] transition"
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] font-display text-base font-extrabold ${
          step.finish ? "bg-yolk-soft text-yolk-ink" : "bg-leaf-soft text-leaf"
        }`}
      >
        №{incubator.number}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">
          {step.message || `День ${step.day}`}
        </span>
        <span className="mt-0.5 block text-[13px] text-muted">
          День {step.day}
          {incubator.duration_days ? ` з ${incubator.duration_days}` : ""}
          {highlight ? "" : ` · ${whenLabel(step.at)}`}
        </span>
      </span>
      {step.finish ? (
        <Badge tone="yolk">Вилуп</Badge>
      ) : highlight ? (
        <Badge tone="leaf">Сьогодні</Badge>
      ) : null}
    </Link>
  );
}

export default function Home() {
  const { data: incubators = [], isLoading, error, refetch } = useQuery({
    queryKey: ["incubators"],
    queryFn: getIncubators,
  });

  const active = incubators.filter((item) => item.state === "incubating");
  const freeCount = incubators.filter((item) => item.state === "available").length;
  const eggs = active.reduce((sum, item) => sum + (item.eggs_amount ?? 0), 0);

  const today: Task[] = active.flatMap((incubator) =>
    incubator.today_steps.map((step) => ({ incubator, step })),
  );

  const upcoming: Task[] = active
    .filter((incubator) => incubator.next_step?.at)
    .map((incubator) => ({ incubator, step: incubator.next_step! }))
    .sort((a, b) => a.step.at!.localeCompare(b.step.at!));

  const firstName = window.Telegram?.WebApp?.initDataUnsafe?.user?.first_name;

  return (
    <div className="pb-6">
      <p className="m-0 text-sm text-muted">{todayLabel()}</p>
      <h1 className="m-0 mt-1 font-display text-[28px] font-extrabold leading-tight">
        {greeting()}
        {firstName ? `, ${firstName}` : ""}!
      </h1>

      {/* ЗВЕДЕННЯ */}
      <section className="mt-5 rounded-3xl bg-leaf p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="m-0 text-[13px] text-leaf-pale">Зараз інкубується</p>
            <div className="mt-1.5 font-display text-[34px] font-extrabold leading-none">
              {isLoading ? "…" : active.length}{" "}
              <span className="text-base font-semibold text-leaf-pale">
                {incubatorsLabel(active.length)}
              </span>
            </div>
          </div>
          {eggs > 0 && (
            <span className="rounded-full bg-yolk px-2.5 py-1.5 text-xs font-semibold text-ink">
              {eggsLabel(eggs)}
            </span>
          )}
        </div>
        <div className="mt-4 flex items-center gap-2.5 border-t border-white/20 pt-3.5 text-sm">
          <Clock3 size={18} className="shrink-0 text-yolk" aria-hidden="true" />
          {upcoming[0] ? (
            <span>
              Наступне нагадування: <b>{whenLabel(upcoming[0].step.at)}</b>
            </span>
          ) : (
            <span>Запланованих нагадувань немає</span>
          )}
        </div>
      </section>

      {/* ШВИДКІ ДІЇ */}
      <div className="mt-3.5 grid grid-cols-2 gap-3">
        <Link
          to="/start"
          className="flex flex-col gap-3 rounded-[20px] bg-white p-4 text-ink no-underline active:scale-[0.98] transition"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-yolk-soft text-yolk-ink">
            <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
          </span>
          <span className="text-[15px] font-semibold leading-snug">
            Запустити інкубацію
            {freeCount > 0 && (
              <span className="block text-xs font-normal text-muted">
                вільних: {freeCount}
              </span>
            )}
          </span>
        </Link>
        <Link
          to="/scanner"
          className="flex flex-col gap-3 rounded-[20px] bg-white p-4 text-ink no-underline active:scale-[0.98] transition"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-leaf-soft text-leaf">
            <ScanLine size={20} aria-hidden="true" />
          </span>
          <span className="text-[15px] font-semibold leading-snug">
            Сканувати QR-код
          </span>
        </Link>
      </div>

      {isLoading && <LoadingBlock text="Завантаження…" />}

      {error && (
        <div className="mt-4">
          <ErrorBlock
            message={error instanceof Error ? error.message : "Помилка завантаження"}
            onRetry={() => void refetch()}
          />
        </div>
      )}

      {!isLoading && !error && (
        <>
          <SectionTitle aside={today.length ? `${today.length}` : undefined}>
            Сьогодні
          </SectionTitle>
          {today.length ? (
            <div className="flex flex-col gap-2.5">
              {today.map((task) => (
                <TaskRow
                  key={`${task.incubator.id}-${task.step.day}`}
                  task={task}
                  highlight
                />
              ))}
            </div>
          ) : (
            <p className="m-0 rounded-[18px] bg-white px-4 py-4 text-sm text-muted">
              На сьогодні нових кроків немає.
            </p>
          )}

          {upcoming.length > 0 && (
            <>
              <SectionTitle>Найближчі кроки</SectionTitle>
              <div className="flex flex-col gap-2.5">
                {upcoming.slice(0, 3).map((task) => (
                  <TaskRow
                    key={`${task.incubator.id}-${task.step.day}`}
                    task={task}
                    highlight={false}
                  />
                ))}
              </div>
            </>
          )}

          {incubators.length === 0 && (
            <div className="mt-6 flex flex-col items-center gap-2 rounded-[22px] border-[1.5px] border-dashed border-stroke p-8 text-center">
              <Egg size={28} className="text-muted" aria-hidden="true" />
              <p className="m-0 text-sm text-muted">
                У компанії ще немає інкубаторів.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
