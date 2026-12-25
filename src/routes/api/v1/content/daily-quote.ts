import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { withApi } from "@/lib/api/handler.server";
import {
  fallbackDailyQuote,
  stableDateIndex,
  type DailyQuote,
  type MotivationCategory,
  utcDateKey,
} from "@/lib/daily-motivation";

type QuoteRow = Database["public"]["Tables"]["motivational_quotes"]["Row"];

function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
  if (!url || !key) return null;

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function toDailyQuote(row: QuoteRow, dateKey: string): DailyQuote {
  return {
    id: row.id,
    quoteText: row.quote_text,
    author: row.author,
    category: row.category as MotivationCategory,
    displayDate: row.display_date,
    dateKey,
  };
}

export const Route = createFileRoute("/api/v1/content/daily-quote")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: withApi(async () => {
        const dateKey = utcDateKey();
        const supabase = publicClient();
        let quote = fallbackDailyQuote(dateKey);

        if (supabase) {
          const { data: featured } = await supabase
            .from("motivational_quotes")
            .select(
              "id, quote_text, author, category, display_date, is_active, created_at, updated_at",
            )
            .eq("display_date", dateKey)
            .eq("is_active", true)
            .maybeSingle();

          if (featured) {
            quote = toDailyQuote(featured, dateKey);
          } else {
            const { data: active } = await supabase
              .from("motivational_quotes")
              .select(
                "id, quote_text, author, category, display_date, is_active, created_at, updated_at",
              )
              .eq("is_active", true)
              .is("display_date", null)
              .order("id", { ascending: true });

            if (active && active.length > 0) {
              const selected = active[stableDateIndex(dateKey, active.length)];
              if (selected) quote = toDailyQuote(selected, dateKey);
            }
          }
        }

        return new Response(JSON.stringify({ success: true, data: quote }), {
          status: 200,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      }),
      OPTIONS: withApi(async () => new Response(null, { status: 204 })),
    },
  },
});
