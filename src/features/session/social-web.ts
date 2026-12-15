import { DRIVER_SOCIAL_CONFIG, appleFullName, randomNonce, sha256Hex, type OAuthPayload } from "./social-auth";

type GoogleIdentity = {
  initialize: (config: { client_id: string; callback: (result: { credential?: string }) => void; auto_select: boolean }) => void;
  renderButton: (element: HTMLElement, options: Record<string, string | number>) => void;
};
type AppleIdentity = {
  init: (config: Record<string, string | boolean>) => void;
  signIn: () => Promise<{ authorization: { id_token: string; code: string; state: string }; user?: { name?: { firstName?: string; lastName?: string } } }>;
};
type IdentityWindow = Window & { google?: { accounts: { id: GoogleIdentity } }; AppleID?: { auth: AppleIdentity } };

let googleScript: Promise<void> | undefined;
let appleScript: Promise<void> | undefined;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    const timer = setTimeout(() => { script.remove(); reject(new Error("Provider unavailable")); }, 15_000);
    script.onload = () => { clearTimeout(timer); resolve(); };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error("Provider unavailable")); };
    document.head.appendChild(script);
  });
}

export async function renderWebGoogle(element: HTMLElement, locale: string, onProof: (proof: OAuthPayload) => void) {
  googleScript ??= loadScript("https://accounts.google.com/gsi/client").catch((error) => { googleScript = undefined; throw error; });
  await googleScript;
  if (!element.isConnected) return;
  const identity = (window as IdentityWindow).google?.accounts.id;
  if (!identity) throw new Error("Google unavailable");
  identity.initialize({ client_id: DRIVER_SOCIAL_CONFIG.googleWebClientId, auto_select: false, callback: (result) => {
    if (element.isConnected && result.credential) onProof({ idToken: result.credential });
  } });
  element.replaceChildren();
  identity.renderButton(element, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill", locale, width: Math.min(400, element.clientWidth) });
}

export async function prepareWebApple() {
  appleScript ??= loadScript("https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js").catch((error) => { appleScript = undefined; throw error; });
  await appleScript;
}

/** Popup result stays in memory; the AHO server verifies the signed token and raw nonce. */
export async function webAppleProof(): Promise<OAuthPayload> {
  const identity = (window as IdentityWindow).AppleID?.auth;
  if (!identity) throw new Error("Apple unavailable");
  const nonce = randomNonce();
  const state = randomNonce();
  identity.init({ clientId: DRIVER_SOCIAL_CONFIG.appleServicesId, scope: "name email", redirectURI: DRIVER_SOCIAL_CONFIG.appleRedirectUrl, state, nonce: await sha256Hex(nonce), usePopup: true });
  const result = await identity.signIn();
  if (result.authorization.state !== state || !result.authorization.id_token || !result.authorization.code) throw new Error("Apple result invalid");
  const fullName = appleFullName(result.user?.name?.firstName, result.user?.name?.lastName);
  return { identityToken: result.authorization.id_token, authorizationCode: result.authorization.code, nonce, ...(fullName ? { fullName } : {}) };
}