export const DRIVER_SUPPORT_PHONE = "+201114300074";
export const DRIVER_SUPPORT_PHONE_DISPLAY = "01114300074";
export const DRIVER_SUPPORT_EMAIL = "Support@aho-eg.com";
export const DRIVER_SUPPORT_TEL = `tel:${DRIVER_SUPPORT_PHONE}`;
export const DRIVER_SUPPORT_MAILTO = `mailto:${DRIVER_SUPPORT_EMAIL}`;

/** Official contact stays consistent even with old cached/server configuration. */
export function supportTel(): string {
  return DRIVER_SUPPORT_TEL;
}
