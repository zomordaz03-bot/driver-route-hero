import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DRIVER_SOCIAL_CONFIG, sha256Hex } from "./social-auth";

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("document", { createElement: () => ({ remove: vi.fn() }), head: { appendChild: (script: { onload: () => void }) => script.onload() } });
});
afterEach(() => { vi.unstubAllGlobals(); });

it("returns the Google credential to the AHO exchange without local provider storage", async () => {
  let callback: ((response: { credential: string }) => void) | undefined;
  const renderButton = vi.fn();
  const initialize = vi.fn((config) => { callback = config.callback; });
  vi.stubGlobal("window", { google: { accounts: { id: { initialize, renderButton } } } });
  const onProof = vi.fn();
  const element = { isConnected: true, replaceChildren: vi.fn(), clientWidth: 320 };
  const { renderWebGoogle } = await import("./social-web");
  await renderWebGoogle(element as unknown as HTMLElement, "en", onProof);
  expect(initialize).toHaveBeenCalledWith(expect.objectContaining({ client_id: DRIVER_SOCIAL_CONFIG.googleWebClientId, auto_select: false }));
  callback?.({ credential: "google-test-proof" });
  expect(onProof).toHaveBeenCalledWith({ idToken: "google-test-proof" });
  expect(renderButton).toHaveBeenCalledWith(element, expect.objectContaining({ locale: "en", width: 320 }));
});

it("sends a hashed Apple nonce to Apple and the raw nonce to AHO", async () => {
  let config: Record<string, string | boolean> = {};
  vi.stubGlobal("window", { AppleID: { auth: {
    init: (value: typeof config) => { config = value; },
    signIn: async () => ({ authorization: { state: config["state"], id_token: "apple-test-proof", code: "code" }, user: { name: { firstName: "Mona", lastName: "Ali" } } }),
  } } });
  const { prepareWebApple, webAppleProof } = await import("./social-web");
  await prepareWebApple();
  const proof = await webAppleProof();
  expect(proof).toMatchObject({ identityToken: "apple-test-proof", authorizationCode: "code", fullName: "Mona Ali" });
  if (!("nonce" in proof)) throw new Error("Missing raw nonce");
  expect(config["nonce"]).toBe(await sha256Hex(proof.nonce));
  expect(config["redirectURI"]).toBe(DRIVER_SOCIAL_CONFIG.appleRedirectUrl);
  expect(config["usePopup"]).toBe(true);
});

it("refuses Apple popup results with a mismatched state", async () => {
  vi.stubGlobal("window", { AppleID: { auth: { init: vi.fn(), signIn: async () => ({ authorization: { state: "wrong-state", id_token: "test", code: "code" } }) } } });
  const { webAppleProof } = await import("./social-web");
  await expect(webAppleProof()).rejects.toThrow("Apple result invalid");
});