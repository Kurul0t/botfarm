import { useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

import BottomNav from "./components/BottomNav";
import Home from "./pages/home/Home";
import Profile from "./pages/profile/Profile";
import IncubatorControl from "./pages/incubating/IncubatorControl";
import IncubatorDetails from "./pages/incubating/IncubatorDetails";
import StartIncubation from "./pages/incubating/StartIncubation";
import Scanner from "./pages/scanner/Scanner";
import ScanResult from "./pages/scanner/ScannerResult";
import QRGenerator from "./pages/scanner/QRGenerator";

import { authTelegram, type AuthResponse } from "./services/auth";

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        platform: string;
        initData: string;

        initDataUnsafe: {
          user?: {
            id: number;
            first_name: string;
            last_name?: string;
            username?: string;
            language_code?: string;
          };
          start_param?: string;
        };

        ready: () => void;

        isVersionAtLeast: (version: string) => boolean;

        showScanQrPopup: (
          params: { text?: string },
          callback?: (text: string) => boolean | void,
        ) => void;

        closeScanQrPopup: () => void;

        showAlert: (message: string) => void;

        onEvent: (event: "scanQrPopupClosed", callback: () => void) => void;

        offEvent: (event: "scanQrPopupClosed", callback: () => void) => void;
      };
    };
  }
}

function FullScreen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-ground p-6 text-center text-ink">
      {children}
    </div>
  );
}

/** Нова сторінка відкривається з початку, а не з прокрутки попередньої. */
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function AppContent() {
  const [auth, setAuth] = useState<AuthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;

    if (!tg?.initData) {
      setAuthError("Відкрийте застосунок через Telegram");
      setLoading(false);
      return;
    }

    tg.ready();

    let cancelled = false;

    async function authenticate() {
      try {
        const data = await authTelegram(tg!.initData);

        if (cancelled) return;

        setAuth(data);
        setAuthError(null);
      } catch (error) {
        if (cancelled) return;

        setAuthError(
          error instanceof Error ? error.message : "Не вдалося авторизуватися",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void authenticate();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <FullScreen>
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-leaf border-t-transparent" />
        <p className="m-0 text-sm text-muted">Авторизація через Telegram…</p>
      </FullScreen>
    );
  }

  if (authError || !auth) {
    return (
      <FullScreen>
        <h1 className="m-0 font-display text-xl font-extrabold">
          Немає доступу
        </h1>
        <p className="m-0 max-w-xs break-words text-sm text-muted">
          {authError ?? "Доступ не підтверджено"}
        </p>
      </FullScreen>
    );
  }

  return (
    <div className="min-h-screen bg-ground pb-24 text-ink">
      <ScrollToTop />
      <main className="mx-auto max-w-2xl px-5 pt-5">
        <Routes>
          <Route path="/" element={<Home />} />

          <Route path="/incubator" element={<IncubatorControl />} />

          <Route path="/incubator/:id" element={<IncubatorDetails />} />

          <Route path="/incubator/:id/start" element={<StartIncubation />} />

          <Route path="/start" element={<StartIncubation />} />

          <Route path="/incubator/:id/qr" element={<QRGenerator />} />

          <Route path="/scanner" element={<Scanner />} />

          <Route path="/scan" element={<ScanResult />} />

          <Route path="/profile" element={<Profile auth={auth} />} />
        </Routes>
      </main>

      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
