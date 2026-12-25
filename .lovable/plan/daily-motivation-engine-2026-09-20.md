# Daily Motivation Engine

## Goal

Add a database-backed daily quote system, launch splash messaging, and one reusable motivation card on Today without duplicating DP's existing motivation area.

## Build

- Use the new `motivational_quotes` library with active status, category, optional featured date, and seeded discipline-focused copy.
- Add `GET /api/v1/content/daily-quote` with UTC date selection, deterministic daily rotation, safe fallback copy, and daily cache headers.
- Add a shared client query/cache layer so the splash screen and Today card resolve to the same quote each day.
- Replace the existing Today motivation box with `DailyMotivationCard`, preserving its acronym content and adding the database quote plus native share/copy fallback.
- Upgrade the existing loading screen into a DP splash state with dynamic motivational copy while account and page data hydrate.

## Validation

- Check the database security linter and document the existing intentional role-check warning.
- Verify the endpoint response, dashboard rendering, share control, phone/tablet layouts, and current build status.

## Technical details

- Public reads use the publishable backend client with row-level rules; no privileged key is used.
- Daily selection prefers an exact `display_date`, otherwise hashes the UTC date into the active quote list.
- The API returns the existing structured success/error envelope and never exposes backend errors.
