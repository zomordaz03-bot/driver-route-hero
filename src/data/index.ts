import { mockDataSource } from "./mock/mock-data-source";
import type { DataSource } from "./repositories/contracts";

/**
 * Single switch point for the app's data source.
 * Phase 2 replaces this with the aho5-backed implementation;
 * no UI or hook needs to change.
 */
export const dataSource: DataSource = mockDataSource;

export const queryKeys = {
  profile: ["driver", "profile"] as const,
  availableOrders: ["orders", "available"] as const,
  activeOrder: ["orders", "active"] as const,
  order: (id: string) => ["orders", "detail", id] as const,
  history: ["orders", "history"] as const,
  earnings: (range: string) => ["earnings", range] as const,
  wallet: ["wallet"] as const,
  notifications: ["notifications"] as const,
};
