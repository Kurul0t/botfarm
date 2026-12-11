import { UserRound } from "lucide-react";

import type { AuthResponse } from "../../services/auth";

export default function Profile({ auth }: { auth: AuthResponse }) {
  const user = window.Telegram?.WebApp?.initDataUnsafe?.user;
  const name =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    "Працівник";

  const rows: [string, string][] = [
    ["Роль", auth.role],
    ["Telegram", user?.username ? `@${user.username}` : String(auth.telegram_user_id)],
    ["Компанія", `№${auth.company_id}`],
  ];

  return (
    <div className="pb-6">
      <h1 className="m-0 font-display text-[26px] font-extrabold">Профіль</h1>

      <section className="mt-5 flex items-center gap-4 rounded-3xl bg-white p-5">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-leaf-soft text-leaf">
          <UserRound size={26} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="m-0 truncate font-display text-lg font-extrabold">
            {name}
          </p>
          <p className="m-0 text-sm capitalize text-muted">{auth.role}</p>
        </div>
      </section>

      <dl className="mt-3 overflow-hidden rounded-[22px] bg-white px-4">
        {rows.map(([label, value], index) => (
          <div
            key={label}
            className={`flex justify-between gap-3 py-3.5 text-sm ${
              index ? "border-t border-line" : ""
            }`}
          >
            <dt className="text-muted">{label}</dt>
            <dd className="m-0 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="m-0 mt-4 px-1 text-[13px] text-muted">
        Нагадування надходять у чат із ботом компанії щодня о 06:00 за Києвом.
      </p>
    </div>
  );
}
