import { useWallet } from "@/features/data-hooks";
import { useSession } from "@/features/session/session-context";
import { cashLimitFor, isCashBlocked } from "./cash-limit";

export function useCashBlock() {
  const { driver } = useSession();
  const wallet = useWallet();
  const limit = cashLimitFor(driver?.joinedAt);
  const cashInHand = wallet.data?.cashInHand ?? 0;
  return { limit, cashInHand, blocked: wallet.isSuccess && isCashBlocked(cashInHand, limit) };
}
