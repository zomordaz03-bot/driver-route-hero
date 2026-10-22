import { describe, expect, it } from "vitest";
import { mapDriver } from "./mappers";

describe("driver review status", () => {
  it("keeps new or phone-verified accounts under document review", () => {
    expect(mapDriver({ id: "new", isVerified: true }, "offline").documentsVerified).toBe(false);
    expect(mapDriver({ id: "new" }, "offline").documentsVerified).toBe(false);
  });
  it("requires explicit document approval", () => {
    expect(mapDriver({ documentsVerified: true }, "offline").documentsVerified).toBe(true);
    expect(mapDriver({ documentsVerified: false, isVerified: true }, "offline").documentsVerified).toBe(false);
  });
  it("keeps a pending driver offline even if the server reports online", () => {
    expect(mapDriver({ documentsVerified: false }, "online").availability).toBe("offline");
    expect(mapDriver({}, "online").availability).toBe("offline");
    expect(mapDriver({ documentsVerified: true }, "online").availability).toBe("online");
  });
});