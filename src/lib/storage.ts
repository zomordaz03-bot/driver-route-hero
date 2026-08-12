/**
 * Single abstraction over browser persistence.
 * Swapping to a native secure store later only touches this file.
 */
function isBrowser() {
  return typeof window !== "undefined";
}

function makeStore(getBackend: () => Storage | undefined) {
  return {
    get<T>(key: string): T | null {
      if (!isBrowser()) return null;
      try {
        const raw = getBackend()?.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    },
    set<T>(key: string, value: T) {
      if (!isBrowser()) return;
      try {
        getBackend()?.setItem(key, JSON.stringify(value));
      } catch {
        /* quota or private mode */
      }
    },
    remove(key: string) {
      if (!isBrowser()) return;
      try {
        getBackend()?.removeItem(key);
      } catch {
        /* noop */
      }
    },
  };
}

export const localStore = makeStore(() => window.localStorage);
export const sessionStore = makeStore(() => window.sessionStorage);

const TOKEN_KEY = "driver.auth.token";

/** Token access is centralised here — never read it directly in components. */
export const secureStorage = {
  getToken: () => localStore.get<string>(TOKEN_KEY),
  setToken: (token: string) => localStore.set(TOKEN_KEY, token),
  clearToken: () => localStore.remove(TOKEN_KEY),
};
