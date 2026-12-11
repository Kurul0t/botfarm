import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

import type { Incubator } from "../services/incubators";

/* ==================================================
   STATUS BADGE
================================================== */

type BadgeTone = "leaf" | "yolk" | "danger" | "neutral";

const toneClasses: Record<BadgeTone, string> = {
  leaf: "bg-leaf-soft text-leaf",
  yolk: "bg-yolk-soft text-yolk-ink",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-sand text-ink",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${toneClasses[tone]}`}
    >
      {children}
    </span>
  );
}

/** Бейдж стану інкубатора з урахуванням «скоро вилуп». */
export function IncubatorBadge({ incubator }: { incubator: Incubator }) {
  if (incubator.state === "broken") {
    return <Badge tone="danger">Несправний</Badge>;
  }

  if (incubator.state === "available") {
    return <Badge tone="neutral">Вільний</Badge>;
  }

  if (incubator.days_remaining != null && incubator.days_remaining <= 3) {
    return <Badge tone="yolk">Скоро вилуп</Badge>;
  }

  return <Badge tone="leaf">Інкубація</Badge>;
}

/* ==================================================
   PROGRESS BAR
================================================== */

export function ProgressBar({
  value,
  tone = "leaf",
  label,
}: {
  value: number;
  tone?: "leaf" | "yolk";
  label: string;
}) {
  const width = Math.min(100, Math.max(0, value));

  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-sand"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(width)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-all ${tone === "yolk" ? "bg-[#D9962A]" : "bg-leaf"}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

/* ==================================================
   BACK BUTTON
================================================== */

export function BackButton({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => navigate(to)}
      className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white text-ink active:scale-95 transition"
    >
      <ChevronLeft size={22} />
    </button>
  );
}

/* ==================================================
   STATES
================================================== */

export function LoadingBlock({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-sm text-muted">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-leaf border-t-transparent" />
      {text}
    </div>
  );
}

export function ErrorBlock({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl bg-danger-soft p-4 text-sm text-danger">
      <p className="m-0">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 font-semibold underline underline-offset-2"
        >
          Спробувати ще раз
        </button>
      )}
    </div>
  );
}

export function SectionTitle({
  children,
  aside,
}: {
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-2.5 mt-6 flex items-baseline justify-between">
      <h2 className="m-0 font-display text-lg font-bold text-ink">
        {children}
      </h2>
      {aside && <span className="text-[13px] text-muted">{aside}</span>}
    </div>
  );
}
