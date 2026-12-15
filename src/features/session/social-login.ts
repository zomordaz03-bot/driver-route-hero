/**
 * Native Google / Apple sign-in for the driver app (Capacitor shells only).
 *
 * Uses @capgo/capacitor-social-login: Google's own account picker (Credential
 * Manager on Android, GoogleSignIn on iPhone) and Apple's system sheet on iPhone.
 * On Android, Apple opens its web sheet with the Services ID and returns through
 * /api/auth/apple/callback → aho-driver://apple-login. The proof is exchanged with
 * AHO by `socialSignIn` in the data source; no provider secret ships in the app.
 */
import {
  DRIVER_SOCIAL_CONFIG,
  appleFullName,
  availableProviders,
  genericSocialError,
  isSocialCancel,
  randomNonce,
  sha256Hex,
  socialLoginUnavailableMessage,
  type OAuthPayload,
  type SocialProvider,
} from "./social-auth";

/** The driver closed the Google/Apple sheet — nothing to show. */
export class SocialCancelled extends Error {
  constructor() {
    super("cancelled");
    this.name = "SocialCancelled";
  }
}

async function nativePlatform(): Promise<{ platform: string; pluginAvailable: boolean }> {
  if (typeof window === "undefined") return { platform: "web", pluginAvailable: false };
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return { platform: "web", pluginAvailable: false };
    return {
      platform: Capacitor.getPlatform(),
      pluginAvailable: Capacitor.isPluginAvailable("SocialLogin"),
    };
  } catch {
    return { platform: "web", pluginAvailable: false };
  }
}

export async function socialProviders(): Promise<SocialProvider[]> {
  const { platform, pluginAvailable } = await nativePlatform();
  return availableProviders(platform, pluginAvailable);
}

export async function socialLoginAvailability() {
  const { platform, pluginAvailable } = await nativePlatform();
  return {
    platform,
    providers: availableProviders(platform, pluginAvailable),
    message: socialLoginUnavailableMessage(platform, pluginAvailable),
  };
}

let initialized: Promise<void> | null = null;

async function plugin() {
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  if (!initialized) {
    const { platform } = await nativePlatform();
    initialized = SocialLogin.initialize({
      google: {
        webClientId: DRIVER_SOCIAL_CONFIG.googleWebClientId,
        iOSClientId: DRIVER_SOCIAL_CONFIG.googleIosClientId,
        // Same audience as Android, so AHO verifies every Google token against the Web client ID.
        iOSServerClientId: DRIVER_SOCIAL_CONFIG.googleWebClientId,
        mode: "online",
      },
      apple: {
        clientId: DRIVER_SOCIAL_CONFIG.appleServicesId,
        // iOS uses the system sheet and must not redirect; Android needs the Return URL.
        redirectUrl: platform === "android" ? DRIVER_SOCIAL_CONFIG.appleRedirectUrl : "",
      },
    }).catch((error: unknown) => {
      initialized = null;
      throw error;
    });
  }
  await initialized;
  return SocialLogin;
}

async function googleProof(): Promise<OAuthPayload> {
  const SocialLogin = await plugin();
  try {
    const res = await SocialLogin.login({ provider: "google", options: {} });
    const result = res.result as { idToken?: string | null; responseType?: string };
    if (!result?.idToken) throw new Error(genericSocialError("google"));
    return { idToken: result.idToken };
  } catch (error) {
    if (isSocialCancel(error)) throw new SocialCancelled();
    throw new Error(genericSocialError("google"));
  } finally {
    // Keep no Google session in the app: the next tap shows the account picker again.
    void SocialLogin.logout({ provider: "google" }).catch(() => undefined);
  }
}

async function appleProof(): Promise<OAuthPayload> {
  const SocialLogin = await plugin();
  // The raw nonce goes to AHO; Apple signs its SHA-256 into the identity token.
  const nonce = randomNonce();
  const hashed = await sha256Hex(nonce);
  try {
    const res = await SocialLogin.login({
      provider: "apple",
      options: { scopes: ["email", "name"], nonce: hashed },
    });
    const result = res.result as {
      idToken?: string | null;
      authorizationCode?: string | null;
      accessToken?: { token?: string | null } | null;
      profile?: { givenName?: string | null; familyName?: string | null };
    };
    if (!result?.idToken) throw new Error(genericSocialError("apple"));
    // iPhone returns the code directly; the Android hand-off carries it as the legacy access token.
    const authorizationCode = result.authorizationCode ?? result.accessToken?.token ?? undefined;
    const fullName = appleFullName(result.profile?.givenName, result.profile?.familyName);
    return {
      identityToken: result.idToken,
      ...(authorizationCode ? { authorizationCode } : {}),
      nonce,
      ...(fullName ? { fullName } : {}),
    };
  } catch (error) {
    if (isSocialCancel(error)) throw new SocialCancelled();
    throw new Error(genericSocialError("apple"));
  }
}

/** Opens the provider sheet and returns the one-time proof for AHO. */
export async function collectSocialProof(provider: SocialProvider): Promise<OAuthPayload> {
  const availability = await socialLoginAvailability();
  if (!availability.providers.includes(provider)) {
    throw new Error(availability.message ?? genericSocialError(provider));
  }
  if (availability.platform === "web") {
    if (provider === "google") throw new Error(genericSocialError(provider));
    try {
      const { webAppleProof } = await import("./social-web");
      return await webAppleProof();
    } catch (error) {
      if (isSocialCancel(error) || (error as { error?: string })?.error === "popup_closed_by_user") throw new SocialCancelled();
      throw new Error(genericSocialError(provider));
    }
  }
  return provider === "google" ? googleProof() : appleProof();
}
