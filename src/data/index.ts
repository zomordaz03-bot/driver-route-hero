import { ahoDataSource } from "./api/aho-data-source";
import { mockDataSource } from "./mock/mock-data-source";
import type { DataSource } from "./repositories/contracts";

/**
 * Single switch point for the app's data source.
 * Default: the live AHO backend shared with the customer app.
 * Set VITE_USE_MOCK_DATA=true to run the UI against local fixtures.
 */
const useMock = import.meta.env["VITE_USE_MOCK_DATA"] === "true";

export const dataSource: DataSource = useMock ? mockDataSource : ahoDataSource;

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
