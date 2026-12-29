import {
  brokeredPreviewStorage,
  type PreviewAuthStorage,
} from "./previewAuthStorage";

const REMEMBER_SESSION_KEY = "mimo-shop-remember-admin-session-v1";
const REMEMBERED_EMAIL_KEY = "mimo-shop-remembered-admin-email-v1";

export function shouldRememberAdminSession() {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(REMEMBER_SESSION_KEY) !== "false";
}

export function getRememberedAdminEmail() {
  if (typeof window === "undefined" || !shouldRememberAdminSession()) return "";
  return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? "";
}

export function saveAdminLoginPreference(email: string, remember: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(REMEMBER_SESSION_KEY, String(remember));
  if (remember) {
    window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
  } else {
    window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  }
}

export function createAdminAuthStorage(): PreviewAuthStorage {
  const previewStorage = brokeredPreviewStorage();
  const persistentStorage = () => {
    if (previewStorage) return previewStorage;
    return typeof window === "undefined" ? undefined : window.localStorage;
  };

  return {
    getItem: async (key) => {
      if (typeof window === "undefined") return null;
      if (!shouldRememberAdminSession()) {
        return window.sessionStorage.getItem(key);
      }
      return (await persistentStorage()?.getItem(key)) ?? null;
    },
    setItem: async (key, value) => {
      if (typeof window === "undefined") return;
      if (!shouldRememberAdminSession()) {
        window.sessionStorage.setItem(key, value);
        return;
      }
      await persistentStorage()?.setItem(key, value);
    },
    removeItem: async (key) => {
      if (typeof window === "undefined") return;
      await persistentStorage()?.removeItem(key);
      window.sessionStorage.removeItem(key);
    },
  };
}
