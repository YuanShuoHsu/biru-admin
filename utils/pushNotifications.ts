import type { components } from "@/types/api";

import { fetcher } from "@/utils/fetcher";

type CreatePushSubscriptionDto =
  components["schemas"]["CreatePushSubscriptionDto"];
type DeletePushSubscriptionDto =
  components["schemas"]["DeletePushSubscriptionDto"];

const permissionListeners = new Set<() => void>();
let permissionStatus: Promise<PermissionStatus | undefined> | null = null;

const notifyPermissionListeners = () =>
  permissionListeners.forEach((listener) => listener());

// https://developer.mozilla.org/en-US/docs/Web/API/PermissionStatus/change_event
const watchPermissionStatus = () =>
  "permissions" in navigator
    ? navigator.permissions
        .query({ name: "notifications" })
        .then((status) => {
          status.addEventListener("change", notifyPermissionListeners);

          return status;
        })
        .catch(() => undefined)
    : Promise.resolve(undefined);

export const subscribeNotificationPermission = (listener: () => void) => {
  permissionStatus ??= watchPermissionStatus();
  permissionListeners.add(listener);

  return () => {
    permissionListeners.delete(listener);
  };
};

const canPush = () =>
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

// https://nextjs.org/docs/app/guides/progressive-web-apps#2-implementing-web-push-notifications
// iPadOS 的 Safari 預設送出 Mac 的 user agent，只能靠觸控點數分辨
const needsInstall = () =>
  (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") &&
      navigator.maxTouchPoints > 1)) &&
  !window.matchMedia("(display-mode: standalone)").matches;

export const getNotificationPermission = () => {
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return "unsupported";
  if (canPush()) return Notification.permission;

  return needsInstall() ? "install" : "unsupported";
};

export const getServerNotificationPermission = () => "unsupported" as const;

// Safari 與 Firefox 只在點擊的同一輪事件內才會跳出詢問，必須在 onClick 裡同步呼叫
export const requestNotificationPermission = () =>
  Notification.requestPermission().then(notifyPermissionListeners);

// https://nextjs.org/docs/app/guides/progressive-web-apps#2-implementing-web-push-notifications
const urlBase64ToUint8Array = (base64String: string) => {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const subscribePush = async (
  lang: CreatePushSubscriptionDto["lang"],
) => {
  await navigator.serviceWorker.register(
    new URL("../lib/service-worker.js", import.meta.url),
    { scope: "/", updateViaCache: "none" },
  );

  const registration = await navigator.serviceWorker.ready;
  const applicationServerKey = urlBase64ToUint8Array(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  );
  const existing = await registration.pushManager.getSubscription();
  const existingKey = existing?.options.applicationServerKey;

  // https://www.w3.org/TR/push-api/#subscribe-method
  // 換了 VAPID 公鑰後，舊訂閱還在時 subscribe() 會丟 InvalidStateError
  if (
    existing &&
    existingKey &&
    new Uint8Array(existingKey).toString() !== applicationServerKey.toString()
  )
    await existing.unsubscribe();

  const sub = await registration.pushManager.subscribe({
    applicationServerKey,
    userVisibleOnly: true,
  });
  const serializedSub = JSON.parse(JSON.stringify(sub));

  await fetcher("/api/push/subscriptions", {
    body: JSON.stringify({
      app: "admin",
      endpoint: serializedSub.endpoint,
      keys: serializedSub.keys,
      lang,
    } satisfies CreatePushSubscriptionDto),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
};

export const unsubscribePush = async () => {
  if (!("serviceWorker" in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const sub = await registration?.pushManager.getSubscription();
    if (!sub) return;

    // 兩者任一成功就收不到推播：後端刪除訂閱，或瀏覽器讓 endpoint 失效
    await Promise.allSettled([
      fetcher("/api/push/subscriptions", {
        body: JSON.stringify({
          endpoint: sub.endpoint,
        } satisfies DeletePushSubscriptionDto),
        headers: { "Content-Type": "application/json" },
        method: "DELETE",
      }),
      sub.unsubscribe(),
    ]);
  } catch {}
};
