import type {
  AppNotification,
  Driver,
  DriverAvailability,
  EarningsRange,
  EarningsSummary,
  Order,
  OrderStatus,
  Page,
  Session,
  Wallet,
  WithdrawalMethod,
  WithdrawalRequest,
} from "../types";

/**
 * Data contracts for the driver app.
 * The mock implementation satisfies these today; the aho5-backed
 * implementation will replace it without touching any UI code.
 */
export interface AuthRepository {
  /** `identifier` is an email or an Egyptian mobile number (same contract as the customer app). */
  login(input: { identifier: string; password: string }): Promise<Session>;
  register(input: {
    code: string;
    fullName: string;
    email: string;
    phone: string;
    password: string;
    nationalId: string;
    city: string;
    vehicle: string;
    /** المركز/المنطقة التابع لها المندوب (اسم عربي — يُحوَّل لكود ثابت عند الإرسال) */
    center?: string;
    /** رقم لوحة المركبة (اختياري لمندوب المشي) */
    plateNumber?: string;
  }): Promise<Session>;
  requestOtp(input: { phone: string }): Promise<{ otpRequired: true; phone: string }>;
  verifyOtp(input: { phone: string; code: string }): Promise<Session>;
  requestPasswordReset(input: { email: string }): Promise<{ sent: true }>;
  logout(): Promise<void>;
}

export interface DriverRepository {
  getProfile(): Promise<Driver>;
  setAvailability(status: DriverAvailability): Promise<Driver>;
}

export interface OrdersRepository {
  listAvailable(cursor?: number): Promise<Page<Order>>;
  getActive(): Promise<Order | null>;
  getById(id: string): Promise<Order>;
  accept(id: string): Promise<Order>;
  reject(id: string, reason?: string): Promise<void>;
  advanceStatus(id: string): Promise<Order>;
  /** Explicit lifecycle transition; rejects invalid state changes. */
  setStatus(
    id: string,
    status: OrderStatus,
    location?: { lat: number; lng: number },
  ): Promise<Order>;
  cancel(id: string, reason?: string, reasonCode?: string): Promise<Order>;
  listHistory(cursor?: number): Promise<Page<Order>>;
}

export interface EarningsRepository {
  getSummary(range: EarningsRange): Promise<EarningsSummary>;
  getWallet(): Promise<Wallet>;
  listWithdrawals(): Promise<WithdrawalRequest[]>;
  requestWithdrawal(input: {
    amount: number;
    method: WithdrawalMethod;
    destination: string;
    note?: string;
  }): Promise<WithdrawalRequest>;
}

export interface NotificationsRepository {
  list(cursor?: number): Promise<Page<AppNotification>>;
  markAllRead(): Promise<void>;
}

export interface DataSource {
  auth: AuthRepository;
  driver: DriverRepository;
  orders: OrdersRepository;
  earnings: EarningsRepository;
  notifications: NotificationsRepository;
}
