import { localStore } from "@/lib/storage";

export const PAYOUT_WALLET_TYPES = ["vodafone_cash", "orange_cash", "etisalat_cash", "we_pay", "instapay"] as const;
export type PayoutWalletType = (typeof PAYOUT_WALLET_TYPES)[number];
export type PayoutWallet = { type: PayoutWalletType; account: string };

export const PAYOUT_WALLET_LABELS: Record<PayoutWalletType, { ar: string; en: string }> = {
  vodafone_cash: { ar: "فودافون كاش", en: "Vodafone Cash" },
  orange_cash: { ar: "أورنج كاش", en: "Orange Cash" },
  etisalat_cash: { ar: "اتصالات كاش", en: "Etisalat Cash" },
  we_pay: { ar: "وي باي", en: "WE Pay" },
  instapay: { ar: "إنستاباي", en: "InstaPay" },
};

const MOBILE_PREFIX: Partial<Record<PayoutWalletType, string>> = {
  vodafone_cash: "010",
  etisalat_cash: "011",
  orange_cash: "012",
  we_pay: "015",
};

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function normalize(value: string) {
  return value.trim().replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/[\s-]/g, "");
}

/** Returns the normalized account, or null when it cannot receive transfers for that wallet type. */
export function validatePayoutWallet(type: PayoutWalletType, raw: string): string | null {
  const value = normalize(raw);
  if (type === "instapay") {
    if (/^01[0125]\d{8}$/.test(value)) return value;
    return /^[a-z0-9._-]{3,40}@instapay$/i.test(value) ? value.toLowerCase() : null;
  }
  const prefix = MOBILE_PREFIX[type];
  return prefix && new RegExp(`^${prefix}\\d{8}$`).test(value) ? value : null;
}

/** Keyed by driver id so a different account on the same phone never inherits another wallet. */
const key = (driverId: string) => `driver.payoutWallet.${driverId}`;
export function readPayoutWallet(driverId: string | undefined): PayoutWallet | null {
  if (!driverId) return null;
  const saved = localStore.get<PayoutWallet>(key(driverId));
  if (!saved || !PAYOUT_WALLET_TYPES.includes(saved.type)) return null;
  const account = validatePayoutWallet(saved.type, saved.account);
  return account ? { type: saved.type, account } : null;
}
export function savePayoutWallet(driverId: string, wallet: PayoutWallet) {
  localStore.set(key(driverId), wallet);
}
