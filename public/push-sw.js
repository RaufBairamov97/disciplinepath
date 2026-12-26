/* Shows phone notifications. The app says which language to use: /push-sw.js?lang=es */
const WORDS = {
  en: {
    today: (m) => `${m.workout.replace(" — ", ", ")} today`,
    about: (m) => `About ${m.minutes} min.`,
    streak: (m) => ` ${m.streak} days in a row. Keep it going.`,
    coach: "Your coach wrote to you",
    client: "A client wrote to you",
    requested: "New session request",
    confirmed: "Your session is confirmed",
    declined: "Your coach can't make that time",
    cancelled: "A session was cancelled",
    open: "Tap to open.",
    news: "Something new for you",
  },
  fr: {
    today: () => "Entraînement aujourd'hui",
    about: (m) => `Environ ${m.minutes} min.`,
    streak: (m) => ` ${m.streak} jours d'affilée. Continue.`,
    coach: "Ton coach t'a écrit",
    client: "Un client t'a écrit",
    requested: "Nouvelle demande de séance",
    confirmed: "Ta séance est confirmée",
    declined: "Ton coach n'est pas libre à cette heure",
    cancelled: "Une séance est annulée",
    open: "Touche pour ouvrir.",
    news: "Du nouveau pour toi",
  },
  es: {
    today: () => "Hoy entrenas",
    about: (m) => `Unos ${m.minutes} min.`,
    streak: (m) => ` ${m.streak} días seguidos. Sigue así.`,
    coach: "Tu entrenador te escribió",
    client: "Un cliente te escribió",
    requested: "Nueva solicitud de sesión",
    confirmed: "Tu sesión está confirmada",
    declined: "Tu entrenador no puede a esa hora",
    cancelled: "Se canceló una sesión",
    open: "Toca para abrir.",
    news: "Algo nuevo para ti",
  },
};
const words = WORDS[new URL(self.location).searchParams.get("lang")] ?? WORDS.en;

function read(message) {
  if (message.kind === "train")
    return {
      title: words.today(message),
      body: words.about(message) + (message.streak > 1 ? words.streak(message) : ""),
      path: "/workouts",
    };
  if (message.kind === "message")
    return { title: words[message.from], body: words.open, path: "/messages" };
  if (message.kind === "booking" && words[message.status])
    return { title: words[message.status], body: words.open, path: "/bookings" };
  return { title: words.news, body: words.open, path: "/dashboard" };
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    /* Browsers want something shown for every push. */
  }
  const { title, body, path } = read(message);
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      // A newer one of the same kind takes its place instead of piling up.
      tag: message.kind ?? "news",
      data: { path },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const address = new URL(event.notification.data?.path ?? "/dashboard", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const open = windows[0];
      if (!open) return self.clients.openWindow(address);
      await open.focus();
      return open.navigate(address).catch(() => self.clients.openWindow(address));
    }),
  );
});
