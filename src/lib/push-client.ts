/**
 * Browser-side push registration (Firebase Cloud Messaging).
 *
 * Must be called from a click handler on a top-level page: browsers ignore
 * permission requests without a user gesture, and reject them outright inside
 * the preview iframe. Every non-success case is reported as a status so the UI
 * can explain what to do instead of throwing.
 */
import { apiClient } from "@/lib/api/client";

const appId = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] as
  string | undefined;
const vapidKey = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] as
  string | undefined;

const firebaseConfig = {
  apiKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] as
    string | undefined,
  projectId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] as
    string | undefined,
  appId,
  messagingSenderId: appId?.split(":")[1] ?? "",
};

export type PushStatus =
  "registered" | "not-configured" | "unsupported" | "open-in-new-tab" | "denied" | "error";

export type PushOutcome = { status: PushStatus; token?: string };

export function pushIsConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    appId &&
    vapidKey &&
    firebaseConfig.messagingSenderId,
  );
}

export async function enablePush(): Promise<PushOutcome> {
  if (!pushIsConfigured()) return { status: "not-configured" };
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    !("serviceWorker" in navigator)
  ) {
    return { status: "unsupported" };
  }
  if (window.top !== window.self) return { status: "open-in-new-tab" };

  try {
    const { initializeApp } = await import("firebase/app");
    const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
    if (!(await isSupported())) return { status: "unsupported" };

    const permission =
      Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission !== "granted") return { status: "denied" };

    const query = new URLSearchParams(firebaseConfig as Record<string, string>).toString();
    const serviceWorkerRegistration = await navigator.serviceWorker.register(
      `/firebase-messaging-sw.js?${query}`,
    );
    const messaging = getMessaging(initializeApp(firebaseConfig as Record<string, string>));
    const token = await getToken(messaging, { vapidKey: vapidKey!, serviceWorkerRegistration });
    if (!token) return { status: "denied" };

    await apiClient.post("/v1/users/push-token", { token, platform: "web" });
    return { status: "registered", token };
  } catch {
    return { status: "error" };
  }
}
