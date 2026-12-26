import * as React from "react";
import { getLang } from "@/lib/i18n";
import { setTranslator, translator } from "@/lib/translate-text";

const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const SKIP = "script,style,noscript,code,pre,textarea,[translate='no']";
/** Matches the class set in the page head while the words load. */
const LOADING_CLASS = "dp-translating";

/**
 * Shows the app in French or Spanish. New text is changed before it is painted,
 * so pages never flash in English. Mark what people wrote themselves, such as
 * names and messages, with translate="no".
 */
export function PageTranslator() {
  React.useEffect(() => {
    const lang = getLang();
    const root = document.documentElement;
    if (lang === "EN") return;
    root.lang = lang.toLowerCase();

    let stopped = false;
    let observer: MutationObserver | undefined;
    // What each text was in English and what we wrote, to tell our own changes from the app's.
    const written = new WeakMap<Node, string>();

    const start = (words: Record<string, string>) => {
      const translate = translator(words);
      setTranslator(translate);

      const changeText = (node: Node) => {
        const now = node.nodeValue ?? "";
        if (written.get(node) === now || node.parentElement?.closest(SKIP)) return;
        const next = translate(now);
        written.set(node, next);
        if (next !== now) node.nodeValue = next;
      };
      const done = new WeakMap<Element, Record<string, string>>();
      const changeAttribute = (el: Element, name: string) => {
        const now = el.getAttribute(name);
        const mine = done.get(el) ?? {};
        // A textarea's own words are skipped, but its label and hint are ours.
        const own = el.matches("textarea") ? el.parentElement : el;
        if (now === null || mine[name] === now || own?.closest(SKIP)) return;
        const next = translate(now);
        done.set(el, { ...mine, [name]: next });
        if (next !== now) el.setAttribute(name, next);
      };
      const changeAll = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) return changeText(node);
        if (!(node instanceof Element)) return;
        const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        for (let text = texts.nextNode(); text; text = texts.nextNode()) changeText(text);
        for (const name of ATTRS) {
          changeAttribute(node, name);
          node.querySelectorAll(`[${name}]`).forEach((el) => changeAttribute(el, name));
        }
      };

      observer = new MutationObserver((changes) => {
        for (const change of changes) {
          if (change.type === "childList") change.addedNodes.forEach(changeAll);
          else if (change.type === "characterData") changeText(change.target);
          else changeAttribute(change.target as Element, change.attributeName!);
        }
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ATTRS,
      });
      changeAll(document.body);
    };

    const list = lang === "FR" ? import("@/lib/translations/fr") : import("@/lib/translations/es");
    list
      .then(({ words }) => !stopped && start(words))
      .catch(() => {
        /* The words did not load: the page stays in English. */
      })
      .finally(() => root.classList.remove(LOADING_CLASS));

    return () => {
      stopped = true;
      observer?.disconnect();
    };
  }, []);
  return null;
}
