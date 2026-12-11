import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";

import {
  getIncubators,
  getInstructions,
  startIncubation,
} from "../../services/incubators";
import { ErrorBlock, LoadingBlock } from "../../components/ui";
import { fullDate, parametersSummary } from "../../lib/format";

function StepLabel({ children }: { children: string }) {
  return (
    <div className="text-xs font-semibold uppercase tracking-[0.06em] text-leaf">
      {children}
    </div>
  );
}

function choiceClass(selected: boolean) {
  return `rounded-2xl p-3.5 text-left text-ink transition ${
    selected
      ? "border-2 border-leaf bg-leaf-soft"
      : "border-[1.5px] border-stroke bg-transparent"
  }`;
}

export default function StartIncubation() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [eggs, setEggs] = useState("");
  const [incubatorId, setIncubatorId] = useState<number | null>(
    id ? Number(id) : null,
  );
  const [instructionId, setInstructionId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [openedAt] = useState(() => Date.now());

  const incubators = useQuery({ queryKey: ["incubators"], queryFn: getIncubators });
  const instructions = useQuery({ queryKey: ["instructions"], queryFn: getInstructions });

  const free = (incubators.data ?? []).filter((item) => item.state === "available");
  const selectedIncubator = free.find((item) => item.id === incubatorId) ?? null;
  const selectedInstruction =
    (instructions.data ?? []).find((item) => item.id === instructionId) ?? null;

  const mutation = useMutation({
    mutationFn: () =>
      startIncubation(incubatorId!, Number(eggs), instructionId!),
    onSuccess: async (incubator) => {
      queryClient.setQueryData(["incubator", incubator.id], incubator);
      await queryClient.invalidateQueries({ queryKey: ["incubators"] });
      navigate(`/incubator/${incubator.id}`, { replace: true });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const count = Number(eggs);

    if (!Number.isInteger(count) || count < 1) {
      setFormError("Вкажіть кількість яєць цілим числом.");
      return;
    }
    if (!selectedIncubator) {
      setFormError("Оберіть вільний інкубатор.");
      return;
    }
    if (selectedIncubator.capacity && count > selectedIncubator.capacity) {
      setFormError(`Інкубатор №${selectedIncubator.number} вміщує до ${selectedIncubator.capacity} яєць.`);
      return;
    }
    if (!selectedInstruction) {
      setFormError("Оберіть інструкцію.");
      return;
    }

    mutation.mutate();
  }

  const loading = incubators.isLoading || instructions.isLoading;
  const loadError = incubators.error ?? instructions.error;

  const hatchDate =
    selectedInstruction?.duration_days != null
      ? new Date(openedAt + selectedInstruction.duration_days * 86_400_000)
      : null;

  const error =
    formError ??
    (mutation.error instanceof Error ? mutation.error.message : null);

  return (
    <form onSubmit={submit} className="pb-6" noValidate>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Скасувати запуск"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white text-ink"
        >
          <X size={20} />
        </button>
        <h1 className="m-0 font-display text-[22px] font-extrabold">
          Запуск інкубації
        </h1>
      </div>

      {loading && <LoadingBlock text="Завантаження…" />}

      {loadError && (
        <div className="mt-4">
          <ErrorBlock
            message={loadError instanceof Error ? loadError.message : "Помилка завантаження"}
            onRetry={() => {
              void incubators.refetch();
              void instructions.refetch();
            }}
          />
        </div>
      )}

      {!loading && !loadError && (
        <>
          {/* КРОК 1 */}
          <section className="mt-5 rounded-[22px] bg-white p-[18px]">
            <StepLabel>Крок 1 · Закладка</StepLabel>
            <label htmlFor="eggs" className="mt-3 block text-sm font-semibold">
              Кількість яєць
            </label>
            <input
              id="eggs"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="Напр., 120"
              value={eggs}
              onChange={(event) => setEggs(event.target.value)}
              className="mt-2 h-[52px] w-full rounded-[14px] border-[1.5px] border-stroke bg-[#FBF9F5] px-4 font-display text-xl font-bold text-ink outline-none focus:border-leaf"
            />
          </section>

          {/* КРОК 2 */}
          <section className="mt-3 rounded-[22px] bg-white p-[18px]">
            <StepLabel>Крок 2 · Інкубатор</StepLabel>
            {free.length ? (
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {free.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={item.id === incubatorId}
                    onClick={() => setIncubatorId(item.id)}
                    className={choiceClass(item.id === incubatorId)}
                  >
                    <span className="block font-display text-[17px] font-extrabold">
                      №{item.number}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {item.capacity ? `до ${item.capacity} яєць` : "місткість не вказана"}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="m-0 mt-3 text-sm text-muted">
                Вільних інкубаторів немає.
              </p>
            )}
          </section>

          {/* КРОК 3 */}
          <section className="mt-3 rounded-[22px] bg-white p-[18px]">
            <StepLabel>Крок 3 · Інструкція</StepLabel>
            <div className="mt-3 flex flex-col gap-2.5">
              {(instructions.data ?? []).map((item) => {
                const summary = parametersSummary(item.start_parameters);

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!item.valid}
                    aria-pressed={item.id === instructionId}
                    onClick={() => setInstructionId(item.id)}
                    className={`${choiceClass(item.id === instructionId)} flex items-center justify-between gap-2.5 disabled:opacity-50`}
                  >
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {item.valid
                          ? `${item.steps_count} кроків${summary ? ` · старт ${summary}` : ""}`
                          : "Інструкція містить помилку"}
                      </span>
                    </span>
                    {item.duration_days != null && (
                      <span
                        className={`shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${
                          item.id === instructionId ? "bg-leaf text-white" : "bg-sand text-ink"
                        }`}
                      >
                        {item.duration_days} д
                      </span>
                    )}
                  </button>
                );
              })}
              {!instructions.data?.length && (
                <p className="m-0 text-sm text-muted">Інструкцій поки немає.</p>
              )}
            </div>
          </section>

          <p className="m-0 mt-4 rounded-[18px] bg-yolk-soft px-4 py-3.5 text-sm text-yolk-deep">
            Перше нагадування прийде в чат із ботом протягом хвилини, наступні —
            щодня о <b>06:00</b>.
            {hatchDate && (
              <>
                {" "}Очікуваний вилуп: <b>{fullDate(hatchDate)}</b>.
              </>
            )}
          </p>

          {error && (
            <div className="mt-3">
              <ErrorBlock message={error} />
            </div>
          )}

          <button
            type="submit"
            disabled={mutation.isPending || !free.length}
            className="mt-3.5 h-14 w-full rounded-[18px] bg-leaf font-display text-base font-bold text-white disabled:opacity-60"
          >
            {mutation.isPending
              ? "Запускаємо…"
              : selectedIncubator
                ? `Запустити інкубатор №${selectedIncubator.number}`
                : "Запустити інкубацію"}
          </button>
        </>
      )}
    </form>
  );
}
