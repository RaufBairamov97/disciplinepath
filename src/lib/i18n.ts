/** Which language the app shows. The words live in `translations/`. */
export type Lang = "EN" | "FR" | "ES";
const PREFS_KEY = "dp_settings_v1";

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

/** Saves the language and opens the page again in it. */
export function setLang(lang: Lang) {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    const prefs = raw ? JSON.parse(raw) : {};
    window.localStorage.setItem(PREFS_KEY, JSON.stringify({ ...prefs, language: lang }));
  } catch {
    return;
  }
  window.location.reload();
}

/** For dates and times. In English the browser decides, as in the US or the UK. */
export const dateLocale = (): string | undefined => {
  const lang = getLang();
  return lang === "EN" ? undefined : lang.toLowerCase();
};
