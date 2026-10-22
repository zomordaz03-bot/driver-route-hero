import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearPendingSelfie, listPendingDocuments, setPendingDocument, setPendingSelfie } from "./pending-documents";
import { uploadPendingDocuments } from "./upload-pending-documents";

const mocks = vi.hoisted(() => ({ upload: vi.fn(), selfie: vi.fn() }));
vi.mock("@/data/api/rider-api", () => ({ uploadDocument: mocks.upload, submitSelfieVerification: mocks.selfie }));

beforeEach(() => {
  for (const doc of listPendingDocuments()) setPendingDocument(doc.type, null);
  clearPendingSelfie();
  mocks.upload.mockReset(); mocks.selfie.mockReset();
});

describe("registration document upload", () => {
  it("retains failed files for retry instead of claiming success", async () => {
    const file = new File(["id"], "id.jpg");
    setPendingDocument("national_id_front", file);
    mocks.upload.mockRejectedValueOnce(new Error("offline"));
    expect(await uploadPendingDocuments()).toEqual({ uploaded: 0, failed: 1 });
    expect(listPendingDocuments()[0]?.file).toBe(file);
    mocks.upload.mockResolvedValueOnce({});
    expect(await uploadPendingDocuments()).toEqual({ uploaded: 1, failed: 0 });
    expect(listPendingDocuments()).toHaveLength(0);
  });
  it("submits one manual-review photo only through the dedicated endpoint", async () => {
    setPendingDocument("selfie", new File(["face"], "selfie.jpg"));
    setPendingSelfie({ sessionId: "manual", challenge: "single_photo_manual_review", reviewMode: "manual", confidence: 0, matchedDocuments: false, fingerprint: {}, frames: ["photo"] });
    mocks.selfie.mockResolvedValueOnce(true);
    expect(await uploadPendingDocuments()).toEqual({ uploaded: 1, failed: 0 });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.selfie.mock.calls[0]?.[0].frames).toEqual(["photo"]);
  });
  it("keeps a rejected or unsupported photo upload queued for retry", async () => {
    const selfie = { sessionId: "manual", challenge: "single_photo_manual_review", reviewMode: "manual" as const, confidence: 0, matchedDocuments: false, fingerprint: {}, frames: ["any-photo"] };
    setPendingSelfie(selfie);
    setPendingDocument("selfie", new File(["any-photo"], "selfie.jpg"));
    mocks.selfie.mockResolvedValueOnce(false);
    expect(await uploadPendingDocuments()).toEqual({ uploaded: 0, failed: 1 });
    expect(listPendingDocuments()).toHaveLength(1);
    mocks.selfie.mockResolvedValueOnce(true);
    expect(await uploadPendingDocuments()).toEqual({ uploaded: 1, failed: 0 });
    expect(mocks.selfie.mock.calls[1]?.[0]).toEqual(selfie);
    expect(listPendingDocuments()).toHaveLength(0);
  });
});