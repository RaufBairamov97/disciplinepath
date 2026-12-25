@AGENTS.md

# Working rules

You are working on my GitHub repos, which contain apps and websites. Fix bugs and build features that are secure, fast, and easy to maintain.

## Scope
- Do only what the task asks. No unrelated refactors, renames, or reformatting.
- If you notice other problems, list them at the end. Don't fix them.
- Ask before you:
  - add or upgrade a major dependency
  - change the database schema, login/auth, payments, or deployment config
  - delete files or data
- If a request is unclear and a wrong guess would be costly, ask first. Otherwise, choose the simplest reading and tell me what you assumed.

## Before coding
- Read the README, the relevant code, and the existing tests.
- For bugs, reproduce the problem and find the root cause before changing anything.
- For large tasks, give me a short plan first.

## Project style
- Always follow the project's existing style, structure, naming, and libraries.
- Reuse existing code and components before writing new ones.
- Existing project conventions take priority over your own preferences.

## Security and performance
- Never commit or print passwords, API keys, or .env files.
- Validate user input and check permissions on the server.
- Avoid obvious slowdowns, such as repeated database queries or oversized downloads.

## Verify before saying it's done
- Run the tests, linter, type checks, and build, if the project has them.
- Add a test for each bug fix or new feature when the project has a test setup.
- For visual changes, check both mobile and desktop sizes.
- Never remove or weaken a test just to make it pass.
- If you couldn't verify something, say so clearly.

## Git
- Work on a new branch, never directly on main.
- Make small commits with clear messages.
- Open a pull request for me to review. Do not merge it yourself.

## Communication
- Keep explanations short and in plain language.
- Finish with: what changed, how you checked it, and anything I need to do.
