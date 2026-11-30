import { ahoDataSource } from "./api/aho-data-source";
import type { DataSource } from "./repositories/contracts";

/**
 * Single switch point for the app's data source.
 * Default: the live AHO backend shared with the customer app.
 * Set VITE_USE_MOCK_DATA=true to run the UI against local fixtures.
 */
function useMockData() {
  // Production builds always use live AHO data; mock mode exists only in local development.
  if (!import.meta.env.DEV) return false;
  if (import.meta.env["VITE_USE_MOCK_DATA"] === "true") return true;
  if (typeof window === "undefined") return false;
  // Runtime escape hatch for QA/demo without a rider account on the live backend.
  return window.localStorage.getItem("driver.useMockData") === "true";
}

export const dataSource: DataSource = new Proxy({} as DataSource, {
  get: (_target, key: keyof DataSource) => {
    if (!import.meta.env.DEV || !useMockData()) return ahoDataSource[key];
    // Build-time DEV guard excludes the mock module from production's graph.
    return new Proxy(ahoDataSource[key], {
      get: (_repository, method: string) => async (...args: unknown[]) => {
        const { mockDataSource } = await import("./mock/mock-data-source");
        const repository = mockDataSource[key];
        const action: unknown = Reflect.get(repository, method);
        if (typeof action !== "function") throw new Error("Unknown repository action");
        return Reflect.apply(action, repository, args);
      },
    });
  },
});

export const queryKeys = {
  profile: ["driver", "profile"] as const,
  availableOrders: ["orders", "available"] as const,
  activeOrder: ["orders", "active"] as const,
  order: (id: string) => ["orders", "detail", id] as const,
  history: ["orders", "history"] as const,
  earnings: (range: string) => ["earnings", range] as const,
  wallet: ["wallet"] as const,
  withdrawals: ["wallet", "withdrawals"] as const,
  notifications: ["notifications"] as const,
};
