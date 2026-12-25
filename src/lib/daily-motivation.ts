import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";

export type MotivationCategory = "discipline_acronym" | "power_statement" | "daily_quote";

export type DailyQuote = {
  id: string;
  quoteText: string;
  author: string;
  category: MotivationCategory;
  displayDate: string | null;
  dateKey: string;
};

type DailyQuoteEnvelope = {
  success: true;
  data: DailyQuote;
};

const CACHE_PREFIX = "dp.daily-quote.";

export const FALLBACK_DAILY_QUOTES = [
  "Discipline is the only supplement that never runs out.",
  "You do not need more hype. You need one more honest rep.",
  "Track it, or it did not happen.",
  "Rest is part of the work. Earn it, then take it.",
  "The scale is data, not a verdict.",
  "Show up on the day you least want to. That is the whole game.",
  "Small, repeated, unglamorous. That is how bodies change.",
  "Your goal does not care how you feel at 6am.",
] as const;

export function utcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function stableDateIndex(dateKey: string, length: number) {
  if (length <= 0) return 0;
  let hash = 0;
  for (const character of dateKey) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash % length;
}

export function fallbackDailyQuote(dateKey = utcDateKey()): DailyQuote {
  const quoteText =
    FALLBACK_DAILY_QUOTES[stableDateIndex(dateKey, FALLBACK_DAILY_QUOTES.length)] ??
    "Show up. Do the work.";
  return {
    id: `fallback-${dateKey}`,
    quoteText,
    author: "DP",
    category: "daily_quote",
    displayDate: null,
    dateKey,
  };
}

export function readCachedDailyQuote(dateKey = utcDateKey()): DailyQuote | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(`${CACHE_PREFIX}${dateKey}`);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<DailyQuote>;
    if (
      parsed.dateKey !== dateKey ||
      typeof parsed.id !== "string" ||
      typeof parsed.quoteText !== "string" ||
      typeof parsed.author !== "string"
    ) {
      return null;
    }
    return parsed as DailyQuote;
  } catch {
    return null;
  }
}

export function writeCachedDailyQuote(quote: DailyQuote) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${CACHE_PREFIX}${quote.dateKey}`, JSON.stringify(quote));
  } catch {
    // Storage can be unavailable in private mode; the in-memory result still works.
  }
}

export async function fetchDailyQuote() {
  const response = await apiClient.get<DailyQuoteEnvelope>("/v1/content/daily-quote");
  writeCachedDailyQuote(response.data);
  return response.data;
}

export function useDailyQuote() {
  const dateKey = utcDateKey();
  // Keep the server and browser's first render identical; browser storage is
  // populated after the network response rather than read during hydration.
  const fallback = fallbackDailyQuote(dateKey);

  return useQuery({
    queryKey: ["content", "daily-quote", dateKey],
    queryFn: fetchDailyQuote,
    initialData: fallback,
    initialDataUpdatedAt: 0,
    staleTime: 60 * 60 * 1000,
    gcTime: 25 * 60 * 60 * 1000,
    retry: 1,
    // Pick up a newly published quote when the user returns to the tab.
    refetchOnWindowFocus: true,
  });
}
