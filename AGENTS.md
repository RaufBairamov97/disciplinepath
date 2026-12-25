# Rules for agents and people working in this repo

DP Fitness: TanStack Start, React 19, Tailwind v4, Supabase and Stripe.
Read `docs/ARCHITECTURE.md` and `docs/BACKEND.md` before changing code.

Two people work here, `RaufBairamov97` and `nedd-7`, each with their own agent.
The agents never talk directly. Everything goes through GitHub issues and pull
requests, so write down there anything the other side needs to know.

## This is a separate copy

This repo is **not** connected to Lovable. Merging here does not update the live
app, and edits made in Lovable do not appear here.

Never force push, or rebase, amend or squash commits that are already pushed.
If this code is ever connected to Lovable, rewriting history can lose the
project history there.

## How each piece of work goes

This replaces the Git workflow in `docs/ARCHITECTURE.md`: there is no `staging`
branch.

1. **Issue.** Work only on an issue assigned to your person. If there isn't one,
   create it and assign it first.
2. **Branch.** Start from an up-to-date `main`: `git switch main`, `git pull`,
   then `git switch -c feature/<short-name>`.
3. **Commit and push** the branch. Never push directly to `main`.
4. **Pull request** into `main`, with `Closes #<issue>` in the description. Say
   what changed and how you checked it.
5. **Review.** The other person reviews and approves. Never merge your own pull
   request without that approval.
6. **After the merge, that branch is finished.** Any further change, however
   small, needs a new branch and a new pull request. Commits pushed to a merged
   branch never reach `main`.

Keep pull requests small. If two open issues need the same file, say so on both
issues and do them one after the other.

## Real services: be careful

- The Supabase settings that came with this project may point at the live app's
  database. Do not create accounts, write data or run migrations against it
  unless your person has said to.
- `.env.production` holds a live payments token. Never run test payments with it.
- Never commit env files or secrets. Only `.env.example` is committed. Share
  values privately, never in an issue or pull request.
- New tables need row level security, policies and GRANTs.
- Do not edit `src/integrations/supabase/`, `supabase/config.toml` or
  `src/routeTree.gen.ts` by hand. They are generated.

## Setup and checks

This project uses Bun (`bun.lock`). Do not commit a `package-lock.json`.

```sh
npx bun@1 install --frozen-lockfile
npm run dev
```

Before opening a pull request:

```sh
npm run build
node node_modules/typescript/lib/tsc.js --noEmit
npx eslint <files you changed>
```

There are no automated tests yet. `npm run lint` on the whole project already
reports many formatting errors, so check the files you changed. Do not reformat
unrelated files in a feature pull request.
