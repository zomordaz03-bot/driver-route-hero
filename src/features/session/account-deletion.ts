import { AppError } from "@/data/api/client";
import { reauthenticate, requestAccountDeletion } from "@/data/api/rider-api";

export type AccountDeletionResult = {
  status?: string;
  scheduledAt?: string;
};

/**
 * Verifies the current rider with AHO before creating the server-owned request.
 * There is deliberately no local-ticket fallback: only the AHO account service
 * can confirm that this rider's deletion request was recorded.
 */
export async function confirmAccountDeletion(
  code: string,
  reason: string,
): Promise<AccountDeletionResult> {
  const verified = await reauthenticate(code.trim());
  if (!verified) {
    throw new AppError("تعذّر تأكيد هويتك. اطلب كود جديد وحاول تاني.", "auth");
  }
  return requestAccountDeletion(reason.trim());
}
