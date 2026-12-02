import { describe, expect, it } from "vitest";
import { validatePayoutWallet } from "./payout-wallet";

describe("payout wallet validation", () => {
  it("accepts a Vodafone Cash number with Arabic digits", () => {
    expect(validatePayoutWallet("vodafone_cash", "٠١٠١٢٣٤٥٦٧٨")).toBe("01012345678");
  });
  it("rejects a number from another network for the chosen wallet", () => {
    expect(validatePayoutWallet("vodafone_cash", "01212345678")).toBeNull();
  });
  it("accepts an InstaPay address or mobile number", () => {
    expect(validatePayoutWallet("instapay", "Ali.H@instapay")).toBe("ali.h@instapay");
    expect(validatePayoutWallet("instapay", "01512345678")).toBe("01512345678");
  });
  it("rejects incomplete numbers", () => {
    expect(validatePayoutWallet("orange_cash", "0121234")).toBeNull();
  });
});
