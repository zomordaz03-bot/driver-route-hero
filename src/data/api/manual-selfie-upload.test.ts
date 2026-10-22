import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitSelfieVerification } from "./rider-api";

const mocks = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("./http", () => ({ api: mocks.api, isMissingEndpoint: () => false, newIdempotencyKey: () => "key", setReauthToken: vi.fn() }));
beforeEach(() => mocks.api.mockReset());
describe("manual selfie upload contract", () => {
  it("sends one neutral image and manual review without pose frames or approval", async () => {
    mocks.api.mockResolvedValueOnce({ status: "pending" });
    expect(await submitSelfieVerification({ sessionId: "photo-session", challenge: "single_photo_manual_review", reviewMode: "manual", confidence: 0, matchedDocuments: false, fingerprint: {}, frames: ["data:image/jpeg;base64,cGhvdG8="] })).toBe(true);
    const call = mocks.api.mock.calls[0];
    if (!call) throw new Error("Upload was not called");
    const [path, options] = call;
    const form = options.body as FormData;
    expect(path).toBe("/rider/verification/selfie");
    expect(form.get("reviewMode")).toBe("manual");
    expect(form.get("confidence")).toBe("0");
    expect(form.get("matchedDocuments")).toBe("false");
    expect(form.get("frames[neutral]")).toBeInstanceOf(Blob);
    expect(form.has("frames[right]")).toBe(false);
    expect(form.has("frames[left]")).toBe(false);
  });
});