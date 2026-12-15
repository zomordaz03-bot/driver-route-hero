import { describe, expect, it } from "vitest";
import {
  DRIVER_SOCIAL_CONFIG,
  appleCallbackRedirect,
  appleFullName,
  availableProviders,
  googleIosUrlScheme,
  isAppleCallbackLink,
  isGoogleClientId,
  isSocialCancel,
  oauthErrorMessage,
  oauthRequestBody,
  oauthRoleError,
  parseOAuthResponse,
  randomNonce,
  registrationDraft,
  sha256Hex,
  socialLoginUnavailableMessage,
} from "./social-auth";

const JWT = "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";

describe("driver social sign-in contract", () => {
  it("ships only public, well-formed client identifiers", () => {
    expect(isGoogleClientId(DRIVER_SOCIAL_CONFIG.googleWebClientId)).toBe(true);
    expect(isGoogleClientId(DRIVER_SOCIAL_CONFIG.googleAndroidClientId)).toBe(true);
    expect(isGoogleClientId(DRIVER_SOCIAL_CONFIG.googleIosClientId)).toBe(true);
    expect(DRIVER_SOCIAL_CONFIG.appleServicesId).toBe("com.aho.driver.service");
    expect(JSON.stringify(DRIVER_SOCIAL_CONFIG)).not.toMatch(/secret|GOCSPX/i);
  });

  it("derives the iOS URL scheme from the iOS client ID", () => {
    expect(googleIosUrlScheme(DRIVER_SOCIAL_CONFIG.googleIosClientId)).toBe(
      "com.googleusercontent.apps.298635346313-hc7tb2pv0nmkg9vpjtmuh71avumoqm73",
    );
    expect(googleIosUrlScheme("nope")).toBeNull();
  });

  it("supports browsers and native shells carrying the plugin", () => {
    expect(availableProviders("android", true)).toEqual(["google", "apple"]);
    expect(availableProviders("ios", true)).toEqual(["google", "apple"]);
    expect(availableProviders("android", false)).toEqual([]);
    expect(availableProviders("web", true)).toEqual(["google", "apple"]);
    expect(availableProviders("web", false)).toEqual(["google", "apple"]);
  });

  it("always asks for the driver flow from a mobile client", () => {
    expect(oauthRequestBody({ idToken: "t" })).toEqual({
      idToken: "t",
      app: "driver",
      client: "mobile",
    });
    expect(oauthRequestBody({ identityToken: "a", nonce: "n" })).toMatchObject({
      app: "driver",
      client: "mobile",
      nonce: "n",
    });
  });

  it("allows browsers without requiring the native plugin", () => {
    expect(socialLoginUnavailableMessage("web", false)).toBeNull();
    expect(socialLoginUnavailableMessage("web", true)).toBeNull();
  });

  it("requires an updated shell when the native plugin is missing", () => {
    expect(socialLoginUnavailableMessage("android", false)).toContain("حدّث تطبيق");
    expect(socialLoginUnavailableMessage("ios", false)).toContain("حدّث تطبيق");
  });

  it("allows configured native shells without an unavailable message", () => {
    expect(socialLoginUnavailableMessage("android", true)).toBeNull();
    expect(socialLoginUnavailableMessage("ios", true)).toBeNull();
  });

  it("reads tokens and the rider-registration flag from the server", () => {
    expect(
      parseOAuthResponse({
        accessToken: "a",
        refreshToken: "r",
        user: { role: "rider" },
        needsRiderRegistration: false,
      }),
    ).toMatchObject({
      tokens: { accessToken: "a", refreshToken: "r" },
      needsRiderRegistration: false,
    });
    expect(
      parseOAuthResponse({
        tokens: { accessToken: "a" },
        needsRiderRegistration: true,
        isNewUser: true,
      }),
    ).toMatchObject({
      needsRiderRegistration: true,
      isNewUser: true,
    });
    // Without the flag, only a customer-role account still needs the rider step.
    expect(
      parseOAuthResponse({ accessToken: "a", user: { role: "customer" } })?.needsRiderRegistration,
    ).toBe(true);
    expect(
      parseOAuthResponse({ accessToken: "a", user: { role: "driver" } })?.needsRiderRegistration,
    ).toBe(false);
    expect(parseOAuthResponse({ user: { role: "rider" } })).toBeNull();
  });

  it("refuses non-rider roles for a finished session", () => {
    expect(oauthRoleError({ role: "rider" })).toBeNull();
    expect(oauthRoleError({ role: "Captain" })).toBeNull();
    expect(oauthRoleError({})).toBeNull();
    expect(oauthRoleError({ role: "merchant" })).toContain("مش حساب مندوب");
  });

  it("maps stable backend reasons and never says wrong password", () => {
    expect(oauthErrorMessage("google", "ACCOUNT_EXISTS_LOGIN_REQUIRED", 409)).toContain(
      "بالإيميل وكلمة المرور",
    );
    expect(oauthErrorMessage("apple", "ROLE_MISMATCH", 403)).toContain("مندوب");
    expect(oauthErrorMessage("google", null, 404)).toContain("لسه مش متاح");
    expect(oauthErrorMessage("apple", null, 401, "Invalid password")).toBe(
      "تعذر الدخول بـ Apple. حاول تاني.",
    );
    expect(oauthErrorMessage("google", null, 500, "مشكلة مؤقتة")).toBe("مشكلة مؤقتة");
  });

  it("treats a closed sheet as cancel, not an error", () => {
    expect(isSocialCancel({ code: "USER_CANCELLED", message: "x" })).toBe(true);
    expect(isSocialCancel(new Error("Google Sign-In cancelled by user"))).toBe(true);
    expect(isSocialCancel(new Error("network down"))).toBe(false);
    expect(isSocialCancel(null)).toBe(false);
  });

  it("hashes the Apple nonce with SHA-256 and keeps the raw one random", async () => {
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    const a = randomNonce();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(randomNonce()).not.toBe(a);
  });

  it("prefills the rider form from the provider profile", () => {
    expect(appleFullName(" Mona ", "Ali")).toBe("Mona Ali");
    expect(appleFullName(null, " ")).toBeUndefined();
    expect(registrationDraft("google", { name: "أحمد علي", email: " Ahmed@Gmail.com " })).toEqual({
      provider: "google",
      fullName: "أحمد علي",
      email: "ahmed@gmail.com",
    });
    expect(registrationDraft("apple", undefined, "Mona Ali")).toEqual({
      provider: "apple",
      fullName: "Mona Ali",
      email: "",
    });
  });
});

describe("Apple Return URL hand-off", () => {
  const state = "3f1c2a8e-1111-4222-8333-944455556666";

  it("hands a valid Apple result to the app scheme", () => {
    const url = new URL(appleCallbackRedirect({ state, id_token: JWT, code: "c.0.abc" }));
    expect(url.protocol).toBe("aho-driver:");
    expect(url.host).toBe("apple-login");
    expect(url.searchParams.get("success")).toBe("true");
    expect(url.searchParams.get("state")).toBe(state);
    expect(url.searchParams.get("id_token")).toBe(JWT);
    expect(url.searchParams.get("access_token")).toBe("c.0.abc");
  });

  it("reports failure without tokens for errors or malformed input", () => {
    for (const form of [
      { state, error: "user_cancelled_authorize" },
      { state, id_token: "not-a-jwt", code: "c" },
      { state, id_token: JWT, code: "" },
      { state: "bad state!", id_token: JWT, code: "c" },
      { state, id_token: `${JWT}"><script>`, code: "c" },
    ]) {
      const url = new URL(appleCallbackRedirect(form));
      expect(url.searchParams.get("success")).toBe("false");
      expect(url.searchParams.get("id_token")).toBeNull();
      expect(url.searchParams.get("access_token")).toBeNull();
    }
  });

  it("is never routed inside the app", () => {
    expect(isAppleCallbackLink("aho-driver://apple-login?success=true")).toBe(true);
    expect(isAppleCallbackLink("aho-driver://orders/1")).toBe(false);
  });
});
