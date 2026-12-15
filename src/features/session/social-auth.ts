/**
 * Pure helpers for "Continue with Google" and "Sign in with Apple" in the driver app.
 *
 * Same contract as the customer app (aho-2026-daqa mobile/src/lib/social-auth.ts):
 * the native sheet returns a one-time proof (Google idToken / Apple identityToken),
 * the official AHO backend verifies it at `POST /auth/oauth/:provider` and issues
 * the normal AHO session. `app: "driver"` only selects the driver flow; the role
 * always comes from the server. No provider secret ships in the app.
 *
 * Nothing here touches Capacitor or React so it stays unit-testable.
 */
import type { AuthTokens } from "@/data/api/http";

export type SocialProvider = "google" | "apple";

/** Public client identifiers (not secrets) from AHO's Google Cloud / Apple Developer accounts. */
export const DRIVER_SOCIAL_CONFIG = {
  googleWebClientId: "298635346313-dfee349m0u1ubhfh0h0pd5p5n0b77mq5.apps.googleusercontent.com",
  googleAndroidClientId: "298635346313-epbv93hi38nr8tufp7irk52ei0kmrmp1.apps.googleusercontent.com",
  googleIosClientId: "298635346313-hc7tb2pv0nmkg9vpjtmuh71avumoqm73.apps.googleusercontent.com",
  appleBundleId: "com.aho.driver",
  /** Apple Services ID used by the web sign-in sheet on Android. */
  appleServicesId: "com.aho.driver.service",
  /** Return URL registered for the Services ID; implemented by src/routes/api/auth.apple.callback.ts. */
  appleRedirectUrl: "https://server-driver.aho-server.online/api/auth/apple/callback",
  /** Custom scheme the callback hands the Apple result back on (Android manifest: aho-driver). */
  appleAppCallback: "aho-driver://apple-login",
} as const;

const GOOGLE_CLIENT_ID = /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/;

export function isGoogleClientId(value: unknown): value is string {
  return typeof value === "string" && GOOGLE_CLIENT_ID.test(value.trim());
}

/** iOS needs the reversed client ID registered as a URL scheme in Info.plist. */
export function googleIosUrlScheme(iosClientId: unknown): string | null {
  if (!isGoogleClientId(iosClientId)) return null;
  return `com.googleusercontent.apps.${iosClientId.trim().replace(/\.apps\.googleusercontent\.com$/, "")}`;
}

/**
 * Browsers use official provider SDKs; native shells require the sign-in plugin.
 * An older store build lacking the plugin keeps email authentication available.
 * Apple on Android goes through Apple's web sheet with the Services ID.
 */
export function availableProviders(platform: string, pluginAvailable: boolean): SocialProvider[] {
  if (platform === "web") return ["google", "apple"];
  if (!pluginAvailable) return [];
  if (platform === "ios" || platform === "android") return ["google", "apple"];
  return [];
}

/** Keep the controls visible everywhere without pretending an unsupported shell can authenticate. */
export function socialLoginUnavailableMessage(platform: string, pluginAvailable: boolean): string | null {
  if (availableProviders(platform, pluginAvailable).length) return null;
  return "حدّث تطبيق أهو لآخر نسخة عشان تستخدم الدخول بجوجل أو Apple.";
}

export type OAuthPayload =
  | { idToken: string }
  | { identityToken: string; authorizationCode?: string; nonce: string; fullName?: string };

export function oauthRequestBody(payload: OAuthPayload) {
  return { ...payload, app: "driver" as const, client: "mobile" as const };
}

export type OAuthUser = {
  _id?: string;
  id?: string;
  name?: string;
  fullName?: string;
  email?: string;
  phone?: string | null;
  role?: string;
};

export type OAuthSession = {
  tokens: AuthTokens;
  user?: OAuthUser | undefined;
  /** The account exists but has no rider profile yet: finish on the driver sign-up screen. */
  needsRiderRegistration: boolean;
  isNewUser: boolean;
};

export const RIDER_ROLES = ["rider", "driver", "captain", "delivery", "courier"];

function roleOf(user: OAuthUser | undefined): string {
  return typeof user?.role === "string" ? user.role.toLowerCase() : "";
}

/** Accepts `{ accessToken }` or `{ tokens: {...} }`, with the `data` envelope already removed. */
export function parseOAuthResponse(res: unknown): OAuthSession | null {
  const r = (res ?? {}) as AuthTokens & {
    tokens?: AuthTokens;
    user?: OAuthUser;
    needsRiderRegistration?: boolean;
    isNewUser?: boolean;
  };
  const accessToken = r.accessToken ?? r.tokens?.accessToken;
  if (!accessToken) return null;
  const refreshToken = r.refreshToken ?? r.tokens?.refreshToken;
  const role = roleOf(r.user);
  // The server flag wins; without it, only a customer-role account still needs the rider step.
  const needsRiderRegistration =
    typeof r.needsRiderRegistration === "boolean" ? r.needsRiderRegistration : role === "customer";
  return {
    tokens: refreshToken ? { accessToken, refreshToken } : { accessToken },
    user: r.user,
    needsRiderRegistration,
    isNewUser: r.isNewUser === true,
  };
}

/** A finished session must be a rider account; anything else is refused without a session. */
export function oauthRoleError(user: OAuthUser | undefined): string | null {
  const role = roleOf(user);
  if (!role || RIDER_ROLES.includes(role)) return null;
  return "الحساب ده مش حساب مندوب. اطلب من إدارة أهو تحويله لحساب مندوب.";
}

const GENERIC: Record<SocialProvider, string> = {
  google: "تعذر الدخول بجوجل. حاول تاني.",
  apple: "تعذر الدخول بـ Apple. حاول تاني.",
};

export function genericSocialError(provider: SocialProvider): string {
  return GENERIC[provider];
}

/** Stable backend reasons → the driver's next step, in Arabic. */
export function oauthErrorMessage(
  provider: SocialProvider,
  reason: string | null | undefined,
  status: number,
  serverMessage?: string,
): string {
  switch (reason) {
    case "ACCOUNT_EXISTS_LOGIN_REQUIRED":
      return "عندك حساب بنفس الإيميل. ادخل بالإيميل وكلمة المرور الأول.";
    case "OAUTH_EMAIL_UNVERIFIED":
      return "الإيميل ده مش متأكد عند مزود الدخول. ادخل بالإيميل وكلمة المرور.";
    case "OAUTH_TOKEN_INVALID":
      return "تعذر التأكد من حسابك. حاول تاني.";
    case "ACCOUNT_DISABLED":
      return "الحساب ده متوقف. كلّم الدعم.";
    case "ROLE_MISMATCH":
      return "الحساب ده مش حساب مندوب. اطلب من إدارة أهو تحويله لحساب مندوب.";
  }
  if (status === 404 || status === 501)
    return "الدخول بالطريقة دي لسه مش متاح. ادخل بالإيميل وكلمة المرور.";
  // A bare 401 here is never "wrong password" — the generic text would mislead.
  if (status === 401 || status === 403) return GENERIC[provider];
  return serverMessage || GENERIC[provider];
}

/** Apple sends the name on the first sign-in only. */
export function appleFullName(given?: string | null, family?: string | null): string | undefined {
  const name = [given, family]
    .map((p) => (p ?? "").trim())
    .filter(Boolean)
    .join(" ");
  return name || undefined;
}

/** The native sheet was closed by the driver: not an error to show. */
export function isSocialCancel(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: unknown; message?: unknown };
  if (e.code === "USER_CANCELLED") return true;
  const message = typeof e.message === "string" ? e.message.toLowerCase() : "";
  return /cancel(l)?ed|user cancelled|canceled by user/.test(message);
}

/** 32 random bytes as hex: the raw nonce kept by the app and sent to AHO. */
export function randomNonce(bytes = 32): string {
  const data = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(data);
  return Array.from(data, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Apple signs SHA-256(rawNonce) into the identity token; the server checks the match. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Name/email the provider shared, to prefill the rider sign-up form. */
export type SocialRegistrationDraft = { provider: SocialProvider; fullName: string; email: string };

export function registrationDraft(
  provider: SocialProvider,
  user: OAuthUser | undefined,
  fallbackName?: string,
): SocialRegistrationDraft {
  return {
    provider,
    fullName: (user?.name ?? user?.fullName ?? fallbackName ?? "").trim(),
    email: (user?.email ?? "").trim().toLowerCase(),
  };
}

const STATE = /^[A-Za-z0-9-]{8,128}$/;
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
const CODE = /^[A-Za-z0-9._-]{1,512}$/;

/**
 * Apple posts the Android web sign-in result to the Return URL (response_mode=form_post).
 * The page hands it to the app through the custom scheme the native plugin listens on,
 * in the plugin's documented legacy shape (`access_token` carries the authorization code).
 * Malformed input never produces a success link.
 */
export function appleCallbackRedirect(form: {
  state?: string | null;
  id_token?: string | null;
  code?: string | null;
  error?: string | null;
}): string {
  const state = form.state && STATE.test(form.state) ? form.state : "";
  const params = new URLSearchParams();
  const idToken = form.id_token ?? "";
  const code = form.code ?? "";
  const ok = !form.error && state && idToken.length <= 8192 && JWT.test(idToken) && CODE.test(code);
  params.set("success", ok ? "true" : "false");
  if (state) params.set("state", state);
  if (ok) {
    params.set("id_token", idToken);
    params.set("access_token", code);
  }
  return `${DRIVER_SOCIAL_CONFIG.appleAppCallback}?${params.toString()}`;
}

/** The Apple hand-off link is consumed natively and must never become an in-app route. */
export function isAppleCallbackLink(url: string): boolean {
  return url.toLowerCase().startsWith(DRIVER_SOCIAL_CONFIG.appleAppCallback);
}
