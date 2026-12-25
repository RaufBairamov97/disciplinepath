import * as React from "react";
import { getLang, translate, type Lang } from "@/lib/i18n";
import { translateTexts } from "@/lib/translate.functions";

const CACHE_PREFIX = "dp_i18n_cache_";
const ATTRS = ["placeholder", "aria-label", "title"] as const;
const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "TEXTAREA", "SVG"]);

type Cache = Record<string, string>;
const originals = new WeakMap<Node, string>();
const attrOriginals = new WeakMap<Element, Record<string, string>>();

function loadCache(lang: Lang): Cache {
  try {
    return JSON.parse(localStorage.getItem(CACHE_PREFIX + lang) || "{}");
  } catch {
    return {};
  }
}
function saveCache(lang: Lang, c: Cache) {
  try {
    localStorage.setItem(CACHE_PREFIX + lang, JSON.stringify(c));
  } catch {
    /* quota */
  }
}

function translatable(s: string) {
  const t = s.trim();
  return t.length > 1 && t.length < 600 && /[A-Za-z]{2,}/.test(t);
}

function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP.has(e.tagName.toUpperCase())) return true;
    if (e.hasAttribute("data-no-translate") || e.getAttribute("translate") === "no") return true;
  }
  return false;
}

/** Translates every visible text in the app into the chosen language. */
export function PageTranslator() {
  React.useEffect(() => {
    let lang = getLang();
    let cache = loadCache(lang);
    const pending = new Set<string>();
    let inflight = false;
    let timer: number | undefined;
    let writing = false;

    const lookup = (src: string) => {
      if (lang === "EN") return src;
      const key = src.trim();
      const dict = translate(lang, key);
      if (dict !== key) return src.replace(key, dict);
      const c = cache[key];
      if (c) return src.replace(key, c);
      pending.add(key);
      return null;
    };

    const apply = (root: Node) => {
      writing = true;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
      for (const n of nodes) {
        if (skipped(n.parentElement)) continue;
        const cur = n.nodeValue ?? "";
        let orig = originals.get(n);
        // React replaced text since we last translated → new original
        if (orig === undefined || (cur !== orig && cur !== lookupSilent(orig))) {
          orig = cur;
          originals.set(n, orig);
        }
        if (!translatable(orig)) continue;
        const next = lang === "EN" ? orig : lookup(orig);
        if (next !== null && next !== cur) n.nodeValue = next;
      }
      const els =
        root instanceof Element || root instanceof Document
          ? (root as ParentNode).querySelectorAll("[placeholder],[aria-label],[title]")
          : [];
      els.forEach((el) => {
        if (skipped(el)) return;
        const store = attrOriginals.get(el) ?? {};
        for (const a of ATTRS) {
          const cur = el.getAttribute(a);
          if (cur == null) continue;
          if (store[a] === undefined || (cur !== store[a] && cur !== lookupSilent(store[a])))
            store[a] = cur;
          if (!translatable(store[a])) continue;
          const next = lang === "EN" ? store[a] : lookup(store[a]);
          if (next !== null && next !== cur) el.setAttribute(a, next);
        }
        attrOriginals.set(el, store);
      });
      writing = false;
      if (pending.size) schedule();
    };

    const lookupSilent = (src: string) => {
      if (lang === "EN") return src;
      const key = src.trim();
      const dict = translate(lang, key);
      if (dict !== key) return src.replace(key, dict);
      return cache[key] ? src.replace(key, cache[key]) : src;
    };

    const flush = async () => {
      if (inflight || lang === "EN" || !pending.size) return;
      inflight = true;
      const forLang = lang;
      const batch = [...pending].slice(0, 60);
      batch.forEach((b) => pending.delete(b));
      try {
        const res = await translateTexts({ data: { lang: forLang as "FR" | "ES", texts: batch } });
        if (forLang === lang && res.ok) {
          Object.assign(cache, res.map);
          saveCache(lang, cache);
          apply(document.body);
        }
      } catch {
        /* keep English */
      } finally {
        inflight = false;
        if (pending.size) schedule();
      }
    };

    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, 250);
    };

    let raf = 0;
    const observer = new MutationObserver(() => {
      if (writing) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => apply(document.body));
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });

    const onLang = () => {
      lang = getLang();
      cache = loadCache(lang);
      pending.clear();
      document.documentElement.lang = lang.toLowerCase();
      apply(document.body);
    };
    window.addEventListener("dp:lang", onLang);
    window.addEventListener("storage", onLang);
    onLang();

    return () => {
      observer.disconnect();
      window.removeEventListener("dp:lang", onLang);
      window.removeEventListener("storage", onLang);
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
