export const REVIEW_EMAIL = "driver-review@aho-eg.com";
export function isReviewEmail(value: unknown) {
  return typeof value === "string" && value.trim().toLowerCase() === REVIEW_EMAIL;
}
