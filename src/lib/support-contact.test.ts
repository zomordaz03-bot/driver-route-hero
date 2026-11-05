import { expect, it } from "vitest";
import { DRIVER_SUPPORT_TEL } from "./support-contact";
it("calls the confirmed driver support number", () => { expect(DRIVER_SUPPORT_TEL).toBe("tel:+201286600608"); });