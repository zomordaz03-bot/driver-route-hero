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
  it("submits selfie frames only through the dedicated endpoint", async () => {
    setPendingDocument("selfie", new File(["face"], "selfie.jpg"));
    setPendingSelfie({ sessionId: "live", challenge: "turn_right_then_left", confidence: 0.9, matchedDocuments: true, fingerprint: {}, frames: ["neutral", "right", "left"] });
    mocks.selfie.mockResolvedValueOnce(true);
    expect(await uploadPendingDocuments()).toEqual({ uploaded: 1, failed: 0 });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.selfie.mock.calls[0]?.[0].frames).toEqual(["neutral", "right", "left"]);
  });
});