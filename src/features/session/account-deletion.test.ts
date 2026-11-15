import { beforeEach, describe, expect, it, vi } from "vitest";
import { reauthenticate, requestAccountDeletion } from "@/data/api/rider-api";
import { confirmAccountDeletion } from "./account-deletion";

vi.mock("@/data/api/rider-api", () => ({
  reauthenticate: vi.fn(),
  requestAccountDeletion: vi.fn(),
}));

const reauthMock = vi.mocked(reauthenticate);
const deletionMock = vi.mocked(requestAccountDeletion);

describe("AHO account deletion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates the deletion request on the authenticated AHO account after OTP verification", async () => {
    reauthMock.mockResolvedValue(true);
    deletionMock.mockResolvedValue({ status: "pending", scheduledAt: "2026-11-29" });

    await expect(confirmAccountDeletion("123456", "  لم أعد أعمل مع أهو  ")).resolves.toEqual({
      status: "pending",
      scheduledAt: "2026-11-29",
    });
    expect(reauthMock).toHaveBeenCalledWith("123456");
    expect(deletionMock).toHaveBeenCalledWith("لم أعد أعمل مع أهو");
  });

  it("never creates a deletion request when AHO identity verification fails", async () => {
    reauthMock.mockResolvedValue(false);

    await expect(confirmAccountDeletion("000000", "")).rejects.toThrow("تعذّر تأكيد هويتك");
    expect(deletionMock).not.toHaveBeenCalled();
  });

  it("surfaces the AHO server rejection instead of reporting a local success", async () => {
    reauthMock.mockResolvedValue(true);
    deletionMock.mockRejectedValue(new Error("الحساب عليه مستحقات يجب تسويتها أولاً"));

    await expect(confirmAccountDeletion("123456", "")).rejects.toThrow(
      "الحساب عليه مستحقات يجب تسويتها أولاً",
    );
  });
});
