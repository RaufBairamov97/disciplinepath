/** Phone notifications in the browser: turn them on, off, and keep them working. */
import { apiClient } from "@/lib/api/client";
import { getLang } from "@/lib/i18n";
import { deviceSchema } from "@/lib/push-devices";

const PATH = "/v1/users/push-token";
const SEEN_KEY = "dp_push_seen";

export type PushState =
  | "off"
  | "on"
  /** The person said no before. Only they can change that, in the browser. */
  | "blocked"
  /** On iPhone this only works once the app is on the home screen. */
  | "add-to-home-screen"
  | "unsupported";

const isIphone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);

const findDevice = async () =>
  (await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription()) ??
  null;

export async function pushState(): Promise<PushState> {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window))
    return isIphone() ? "add-to-home-screen" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && (await findDevice()) ? "on" : "off";
}

/** The worker speaks the language that is in its address. */
async function worker() {
  await navigator.serviceWorker.register(`/push-sw.js?lang=${getLang().toLowerCase()}`);
  return navigator.serviceWorker.ready;
}

const toBytes = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const today = () => new Date().toDateString();
const remember = (value: string | null) => {
  try {
    if (value) localStorage.setItem(SEEN_KEY, value);
    else localStorage.removeItem(SEEN_KEY);
  } catch {
    /* It is saved again next time. */
  }
};

async function signUpDevice() {
  const [{ pushManager }, answer] = await Promise.all([
    worker(),
    apiClient.get<{ data: { publicKey: string } }>(PATH),
  ]);
  const key = toBytes(answer.data.publicKey);
  let device = await pushManager.getSubscription();
  const usedKey = device?.options.applicationServerKey;
  if (device && (!usedKey || new Uint8Array(usedKey).join() !== key.join())) {
    await device.unsubscribe();
    device = null;
  }
  device ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await apiClient.post(PATH, deviceSchema.parse(device.toJSON()));
  remember(today());
}

/** Call it from a tap: browsers ignore the question otherwise. */
export async function turnOnPush(): Promise<PushState> {
  if ((await Notification.requestPermission()) !== "granted")
    return Notification.permission === "denied" ? "blocked" : "off";
  // Someone else may have used this phone, so it always starts as a new device.
  await (await findDevice())?.unsubscribe();
  await signUpDevice();
  return "on";
}

export async function turnOffPush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const device = await findDevice();
  remember(null);
  if (!device) return;
  // Once the browser drops the device nothing arrives, even if we can't be reached.
  const told = apiClient.delete(PATH, { body: deviceSchema.parse(device.toJSON()) });
  await Promise.allSettled([told, device.unsubscribe()]);
}

/** Tells the server, once a day, that this person still uses the app here. */
export async function keepPush(): Promise<void> {
  if ((await pushState()) !== "on") return;
  await worker();
  if (localStorage.getItem(SEEN_KEY) !== today()) await signUpDevice();
}
