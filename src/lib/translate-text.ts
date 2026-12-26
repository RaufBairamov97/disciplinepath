/**
 * Turns an English text from the app into another language, using only the
 * built-in lists. Nothing is sent anywhere. Unknown text stays in English.
 *
 * Keys can hold gaps: "{0}" is any text, "{#0}" is a number. In the translation,
 * "{_0}" starts with a small letter, as in "le {_0}" for "le lundi".
 */
type Pattern = { match: RegExp; gaps: string[]; to: string; fixed: number };

const GAP = /\{([#_]?)(\d)\}/g;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NUMBER = "[\\d.,/¼½¾⅓⅔–-]+";

const swapFirst = (text: string, first: (letter: string) => string) =>
  first(text.charAt(0)) + text.slice(1);
const upper = (letter: string) => letter.toUpperCase();
const lower = (letter: string) => letter.toLowerCase();

export function translator(words: Record<string, string>) {
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  for (const [from, to] of Object.entries(words)) {
    const gaps = [...from.matchAll(GAP)].map((gap) => gap[2]!);
    if (gaps.length === 0) {
      exact.set(from, to);
      continue;
    }
    let source = "";
    let end = 0;
    for (const gap of from.matchAll(GAP)) {
      source += escape(from.slice(end, gap.index)) + (gap[1] === "#" ? `(${NUMBER})` : "(.+?)");
      end = gap.index + gap[0].length;
    }
    source += escape(from.slice(end));
    patterns.push({
      match: new RegExp(`^${source}$`, "s"),
      gaps,
      to,
      fixed: from.replace(GAP, "").length,
    });
  }
  // The most exact pattern wins.
  patterns.sort((a, b) => b.fixed - a.fixed);

  const known = new Map<string, string | null>();

  /** Null when the lists do not know this text. */
  const find = (text: string, depth = 0): string | null => {
    if (!/[A-Za-z]/.test(text) || text.length > 1500 || depth > 4) return null;
    const direct = exact.get(text);
    if (direct !== undefined) return direct;
    const saved = known.get(text);
    if (saved !== undefined) return saved;

    let result: string | null = null;
    const capital = exact.get(swapFirst(text, upper));
    if (capital !== undefined) result = swapFirst(capital, lower);

    if (result === null) {
      for (const { match, gaps, to } of patterns) {
        const found = match.exec(text);
        if (!found) continue;
        result = to.replace(GAP, (_, small: string, gap: string) => {
          const part = found[gaps.indexOf(gap) + 1] ?? "";
          const done = find(part, depth + 1);
          if (done === null) return part;
          return small ? swapFirst(done, lower) : done;
        });
        break;
      }
    }
    // Sentences: all of them, or the text would be half English.
    if (result === null) {
      const sentences = text.split(/(?<=[.!?]) (?=[A-Z])/);
      if (sentences.length > 1) {
        const done = sentences.map((part) => find(part, depth + 1));
        if (done.every((part) => part !== null)) result = done.join(" ");
      }
    }
    // Lists, such as "Knee, Shoulder" or "Mon · Wed". What people typed stays as it is.
    if (result === null) {
      for (const between of [" · ", ": ", ", "]) {
        const at = text.indexOf(between);
        if (at < 1) continue;
        const [first, rest] = [text.slice(0, at), text.slice(at + between.length)];
        const [firstDone, restDone] = [find(first, depth + 1), find(rest, depth)];
        if (firstDone === null && restDone === null) continue;
        result = (firstDone ?? first) + between + (restDone ?? rest);
        break;
      }
    }
    if (known.size > 5000) known.clear();
    known.set(text, result);
    return result;
  };

  /** Keeps the spaces around the text as they were. */
  return (text: string): string => {
    const inside = text.trim();
    if (!inside) return text;
    const done = find(inside.replace(/\s+/g, " "));
    return done === null ? text : text.replace(inside, () => done);
  };
}

let current = (text: string) => text;
export const setTranslator = (translate: (text: string) => string) => {
  current = translate;
};
/** For text that never reaches the page, such as a copied list. */
export const inMyLanguage = (text: string) => current(text);
