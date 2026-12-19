import { wipeLocalData } from "@/features/session/security";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { dataSource } from "@/data";
import type { Driver, DriverAvailability, Session } from "@/data/types";
import { localStore, secureStorage } from "@/lib/storage";
import { clearPendingRegistration } from "@/features/verification/pending-documents";
import { requireDriverActivation } from "./driver-review-policy";
import { refresh } from "@/data/api/http";
import { clearOrderProofs } from "@/features/orders/proof-photo";

type SessionValue = {
  hydrated: boolean;
  driver: Driver | null;
  isAuthenticated: boolean;
  signIn: (session: Session) => void;
  signOut: () => Promise<void>;
  setAvailability: (status: DriverAvailability) => Promise<void>;
  updateDriver: (driver: Driver) => void;
};

const SessionContext = createContext<SessionValue | null>(null);
const DRIVER_KEY = "driver.profile";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [driver, setDriver] = useState<Driver | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const token = secureStorage.getToken();
    const cached = localStore.get<Driver>(DRIVER_KEY);
    if (token && cached) setDriver(cached);
    setHydrated(true);
  }, []);

  // Stay signed in: silently renew the access token on launch, when the app
  // returns to the foreground, and every 30 minutes while open.
  useEffect(() => {
    if (!driver) return;
    const renew = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    renew();
    const timer = window.setInterval(renew, 30 * 60 * 1000);
    document.addEventListener("visibilitychange", renew);
    window.addEventListener("online", renew);
    window.addEventListener("focus", renew);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", renew);
      window.removeEventListener("online", renew);
      window.removeEventListener("focus", renew);
    };
  }, [driver?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const signIn = useCallback((session: Session) => {
    const previous = localStore.get<Driver>(DRIVER_KEY);
    if (previous && previous.id !== session.driver.id) {
      clearPendingRegistration();
      clearOrderProofs();
      localStore.remove("driver.pendingCashConfirmation");
    }
    secureStorage.setToken(session.token);
    localStore.set(DRIVER_KEY, session.driver);
    setDriver(session.driver);
  }, []);

  const updateDriver = useCallback((next: Driver) => {
    localStore.set(DRIVER_KEY, next);
    setDriver(next);
  }, []);

  const signOut = useCallback(async () => {
    await dataSource.auth.logout().catch(() => undefined);
    // Location sharing ends with the session.
    void import("@/features/navigation/background-tracking").then((m) => m.stopBackgroundTracking()).catch(() => undefined);
    wipeLocalData();
    secureStorage.clearToken();
    localStore.remove(DRIVER_KEY);
    setDriver(null);
  }, []);


  const setAvailability = useCallback(
    async (status: DriverAvailability) => {
      if (status !== "offline") requireDriverActivation(driver);
      // Optimistic: show the new status instantly, revert if the server rejects it.
      const previous = driver;
      if (previous) setDriver({ ...previous, availability: status });
      try {
        const updated = await dataSource.driver.setAvailability(status);
        updateDriver(updated);
      } catch (error) {
        if (previous) setDriver(previous);
        throw error;
      }
    },
    [driver, updateDriver],
  );

  const value = useMemo<SessionValue>(
    () => ({
      hydrated,
      driver,
      isAuthenticated: driver !== null,
      signIn,
      signOut,
      setAvailability,
      updateDriver,
    }),
    [hydrated, driver, signIn, signOut, setAvailability, updateDriver],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
