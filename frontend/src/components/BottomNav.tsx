import { NavLink } from "react-router-dom";
import { Home, LayoutGrid, ScanLine, UserRound } from "lucide-react";

const items = [
  { to: "/", label: "Головна", icon: Home, end: true },
  { to: "/incubator", label: "Інкубатори", icon: LayoutGrid, end: false },
  { to: "/scanner", label: "Сканер", icon: ScanLine, end: false },
  { to: "/profile", label: "Профіль", icon: UserRound, end: false },
];

export default function BottomNav() {
  return (
    <nav
      aria-label="Основна навігація"
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-line bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="mx-auto grid h-16 max-w-2xl grid-cols-4">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] no-underline ${
                isActive ? "font-semibold text-leaf" : "text-muted"
              }`
            }
          >
            <Icon size={22} strokeWidth={2} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
