import { describe, expect, it } from "vitest";
import { ApiError } from "@/data/api/http";
import { registrationSchema, registrationServerErrors, validationErrors } from "./registration-validation";

const valid = { fullName: "سائق أهو", phone: "01012345678", password: "abcd", nationalId: "29901010123456", city: "القاهرة", center: "مدينة نصر", vehicle: "دراجة نارية", plateNumber: "ا ب ج 1234" };
describe("registration correction", () => {
  it("identifies every missing field rather than a generic failure", () => {
    const result = registrationSchema.safeParse({ ...valid, fullName: "", phone: "123", password: "a", nationalId: "12", city: "", center: "", plateNumber: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(Object.keys(validationErrors(result.error)).sort()).toEqual(["fullName", "phone", "password", "nationalId", "city", "center", "plateNumber"].sort());
  });
  it("accepts corrections and normalizes Arabic phone and ID digits", () => {
    const parsed = registrationSchema.parse({ ...valid, phone: "٠١٠١٢٣٤٥٦٧٨", nationalId: "٢٩٩٠١٠١٠١٢٣٤٥٦" });
    expect(parsed.phone).toBe("01012345678");
    expect(parsed.nationalId).toBe("29901010123456");
  });
  it("maps server paths to the exact form fields", () => {
    const error = new ApiError("invalid", "validation", 422, null, { error: { details: [{ path: ["vehicle", "plateNumber"], message: "invalid" }, { path: ["phone"], message: "الرقم مسجل بالفعل" }] } });
    expect(Object.keys(registrationServerErrors(error)).sort()).toEqual(["phone", "plateNumber"]);
  });
  it("maps national ID conflict only to national ID", () => {
    expect(Object.keys(registrationServerErrors(new ApiError("الرقم القومي مسجل", "validation", 409, "NATIONAL_ID_IN_USE")))).toEqual(["nationalId"]);
  });
  it("does not invent invalid fields when the server gives no details", () => {
    expect(registrationServerErrors(new ApiError("بيانات التسجيل غير صالحة", "validation", 400, null))).toEqual({});
  });
});