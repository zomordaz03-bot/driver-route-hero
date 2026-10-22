import { describe, expect, it } from "vitest";
import { manualSelfieSubmission } from "./manual-selfie";

describe("single photo manual review", () => {
  it("submits exactly one image without inventing head-turn evidence", () => {
    const dataUrl = "data:image/jpeg;base64,YW55LXBob3Rv";
    const submission = manualSelfieSubmission({ blob: new Blob(["any-photo"]), dataUrl });
    expect(submission.frames).toEqual([dataUrl]);
    expect(submission.challenge).toBe("single_photo_manual_review");
    expect(submission.reviewMode).toBe("manual");
  });
  it("does not claim identity or document approval for a captured photo", () => {
    const submission = manualSelfieSubmission({ blob: new Blob(["unclear"]), dataUrl: "data:image/jpeg;base64,dW5jbGVhcg==" });
    expect(submission.confidence).toBe(0);
    expect(submission.matchedDocuments).toBe(false);
  });
});