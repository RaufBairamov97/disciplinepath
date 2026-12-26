import * as React from "react";

export type Lang = "EN" | "FR" | "ES";
const PREFS_KEY = "dp_settings_v1";
const EVENT = "dp:lang";

/** English source text → translations. Missing keys fall back to English. */
const DICT: Record<string, { FR: string; ES: string }> = {
  // Navigation
  Home: { FR: "Accueil", ES: "Inicio" },
  Workout: { FR: "Entraînement", ES: "Entrenar" },
  Food: { FR: "Nutrition", ES: "Comida" },
  Chat: { FR: "Discussion", ES: "Chat" },
  Coach: { FR: "Coach", ES: "Entrenador" },
  Clients: { FR: "Clients", ES: "Clientes" },
  "Check-in": { FR: "Bilan", ES: "Revisión" },
  Bookings: { FR: "Réservations", ES: "Reservas" },
  Book: { FR: "Réserver", ES: "Reservar" },
  Messages: { FR: "Messages", ES: "Mensajes" },
  Privacy: { FR: "Confidentialité", ES: "Privacidad" },
  "Privacy & data": { FR: "Confidentialité et données", ES: "Privacidad y datos" },
  "Client messages": { FR: "Messages clients", ES: "Mensajes de clientes" },
  Settings: { FR: "Paramètres", ES: "Ajustes" },
  "Log out": { FR: "Déconnexion", ES: "Cerrar sesión" },
  "Open menu": { FR: "Ouvrir le menu", ES: "Abrir menú" },
  "DP Navigation": { FR: "Navigation DP", ES: "Navegación DP" },
  // Footer
  "DP is coaching guidance, not medical care.": {
    FR: "DP est un accompagnement sportif, pas un soin médical.",
    ES: "DP es orientación deportiva, no atención médica.",
  },
  "Copyright ©2026 DP. All rights reserved.": {
    FR: "Copyright ©2026 DP. Tous droits réservés.",
    ES: "Copyright ©2026 DP. Todos los derechos reservados.",
  },
  "Terms of Service": { FR: "Conditions d'utilisation", ES: "Términos del servicio" },
  "Privacy Policy": { FR: "Politique de confidentialité", ES: "Política de privacidad" },
  // Settings
  "App Settings": { FR: "Paramètres de l'application", ES: "Ajustes de la aplicación" },
  "Control workout and meal reminders, profile, preferences, security and billing.": {
    FR: "Gérez les rappels d'entraînement et de repas, le profil, les préférences, la sécurité et la facturation.",
    ES: "Controla recordatorios de entrenamiento y comidas, perfil, preferencias, seguridad y facturación.",
  },
  Preferences: { FR: "Préférences", ES: "Preferencias" },
  Profile: { FR: "Profil", ES: "Perfil" },
  "Account & Security": { FR: "Compte et sécurité", ES: "Cuenta y seguridad" },
  "Billing Summary": { FR: "Facturation", ES: "Facturación" },
  Appearance: { FR: "Apparence", ES: "Apariencia" },
  "Privacy & Data": { FR: "Confidentialité et données", ES: "Privacidad y datos" },
  "Application language": { FR: "Langue de l'application", ES: "Idioma de la aplicación" },
  "Interface language.": { FR: "Langue de l'interface.", ES: "Idioma de la interfaz." },
  "Fitness reminders": { FR: "Rappels fitness", ES: "Recordatorios de fitness" },
};

export function getLang(): Lang {
  if (typeof window === "undefined") return "EN";
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    const l = raw ? (JSON.parse(raw) as { language?: Lang }).language : undefined;
    return l === "FR" || l === "ES" ? l : "EN";
  } catch {
    return "EN";
  }
}

export function setLang(lang: Lang) {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    const prefs = raw ? JSON.parse(raw) : {};
    window.localStorage.setItem(PREFS_KEY, JSON.stringify({ ...prefs, language: lang }));
  } catch {
    /* ignore */
  }
  document.documentElement.lang = lang.toLowerCase();
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function translate(lang: Lang, text: string): string {
  if (lang === "EN") return text;
  return DICT[text]?.[lang] ?? text;
}

/** Returns t(text) bound to the current language; re-renders on change. */
export function useT() {
  const lang = React.useSyncExternalStore(subscribe, getLang, () => "EN" as Lang);
  return React.useCallback((text: string) => translate(lang, text), [lang]);
}
