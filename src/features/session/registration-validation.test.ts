import { describe, expect, it } from "vitest";
import { ApiError } from "@/data/api/http";
import { registrationSchema, registrationServerErrors, validationErrors } from "./registration-validation";

const valid = { fullName: "سائق أهو", email: "driver@aho-eg.com", phone: "01012345678", password: "abcdefgh", nationalId: "29901010123456", city: "القاهرة", center: "مدينة نصر", vehicle: "دراجة نارية" };
describe("registration correction", () => {
  it("accepts registration passwords from 8 to 128 characters only", () => {
    for (const length of [8, 128]) expect(registrationSchema.safeParse({ ...valid, password: "a".repeat(length) }).success).toBe(true);
    for (const length of [7, 129]) expect(registrationSchema.safeParse({ ...valid, password: "a".repeat(length) }).success).toBe(false);
  });
  it("maps email conflicts to email", () => {
    expect(registrationServerErrors(new ApiError("الإيميل مسجل", "validation", 409, "EMAIL_EXISTS", { field: "email" }))).toEqual({ email: "الإيميل مسجل" });
  });
  it("maps phone conflicts to phone", () => {
    expect(registrationServerErrors(new ApiError("الرقم مسجل", "validation", 409, "PHONE_EXISTS", { field: "phone" }))).toEqual({ phone: "الرقم مسجل" });
  });
  it("checks only the minimum login requirements, not rider review data", () => {
    const result = registrationSchema.safeParse({ ...valid, fullName: "", phone: "123", password: "a", nationalId: "12", city: "", center: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(Object.keys(validationErrors(result.error)).sort()).toEqual(["phone", "password"].sort());
  });
  it("leaves arbitrary rider data and unavailable areas for the admin", () => {
    const input = { ...valid, fullName: "أ", nationalId: "أي بيانات", city: "القاهرة", center: "الشروق", vehicle: "وسيلة أخرى" };
    expect(registrationSchema.parse(input)).toEqual(input);
    expect(registrationSchema.safeParse({ ...valid, fullName: "", nationalId: "", city: "", center: "", vehicle: "" }).success).toBe(true);
  });
  it("accepts corrections and normalizes Arabic phone and ID digits", () => {
    const parsed = registrationSchema.parse({ ...valid, phone: "٠١٠١٢٣٤٥٦٧٨", nationalId: "٢٩٩٠١٠١٠١٢٣٤٥٦" });
    expect(parsed.phone).toBe("01012345678");
    expect(parsed.nationalId).toBe("٢٩٩٠١٠١٠١٢٣٤٥٦");
  });
  it("maps server paths to the exact form fields", () => {
    const error = new ApiError("invalid", "validation", 422, null, { error: { details: [{ path: ["vehicle"], message: "invalid" }, { path: ["phone"], message: "الرقم مسجل بالفعل" }] } });
    expect(Object.keys(registrationServerErrors(error)).sort()).toEqual(["phone", "vehicle"]);
  });
  it("maps national ID conflict only to national ID", () => {
    expect(Object.keys(registrationServerErrors(new ApiError("الرقم القومي مسجل", "validation", 409, "NATIONAL_ID_IN_USE")))).toEqual(["nationalId"]);
  });
  it("does not invent invalid fields when the server gives no details", () => {
    expect(registrationServerErrors(new ApiError("بيانات التسجيل غير صالحة", "validation", 400, null))).toEqual({});
  });
});