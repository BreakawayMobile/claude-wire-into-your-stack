# Notes: wiring Claude into the Course API

## Server (MCP)
I connected the credential-free **fetch** server (`uvx mcp-server-fetch`) at project scope in `.mcp.json`, so anyone who clones the repo gets it. It's useful here because this API is plain Express 4, so the official Express and body-parser docs are the reference that settles how things actually behave. `.claude/settings.json` allows only `mcp__fetch__fetch`, the server's single read-only tool, rather than the whole server. I used it to read the Express 4 `express.json()` reference. The docs say that when there's no body or the Content-Type doesn't match, `req.body` is `{}`. I confirmed that against the installed Express 4.22 / body-parser 1.20 (`json.js` sets `req.body = req.body || {}`; Express 5 leaves it `undefined` instead), so `const { name, email } = req.body` in `routes/users.js` is safe. The same docs pointed at the gap: malformed JSON goes down a separate error path, and testing it showed the API answers with Express's HTML error page (including a stack trace) instead of `{ "error": ... }`. This project is about wiring, not changing app behaviour, so I've left that as a known issue for a follow-up rather than fixing it here.

## Skill
`.claude/skills/add-api-endpoint` captures the five-file routine every endpoint here repeats: store helpers in `db/store.js`, a route file, the mount in `server.js`, tests, and `docs/api.md`. It also spells out the conventions: 400/404 handling, the `{ error }` shape, and 201 on create / 204 on delete. The description starts with the action ("adding or changing an HTTP endpoint") and quotes the ways people actually ask for it ("add a products endpoint", "add DELETE /users/:id"). It also names what it is *not* for (refactors, lint fixes, README/config edits), so it doesn't fire on every edit to a `.js` file.

Trigger check, with a prompt that doesn't name the skill:
```
claude -p "Add a way to delete a user." --output-format stream-json --verbose \
  --max-turns 3 --allowedTools "Skill Read Glob Grep" | grep -o '"skill":"[^"]*"'
```
**Result:** PENDING

## Command
`/review [base-ref]` (`.claude/commands/review.md`) reviews a branch against the CLAUDE.md conventions before a PR. It scores 9 checks pass/fail/n/a with `file:line` fixes, runs the same lint and test steps CI does, and replies with a verdict. It's worth a shortcut because it's the prompt I'd otherwise retype before every PR. Its `allowed-tools` are limited to read-only git, lint and test, so it runs without permission prompts and can't edit anything. Running it changed the prompt twice. The first run showed it would miss app-wide behaviour changes (checks 7–8 now cover middleware and error handlers) and would fail a branch for problems it didn't introduce (it now fails only on what the diff changes). PR review then showed it noticed uncommitted work without reading it, so it now reads `git diff --cached`, `git diff`, and untracked files in full.

## Hook
A **PostToolUse** hook (it reacts after the edit rather than preventing it) with matcher `Edit|Write|MultiEdit` runs `.claude/hooks/lint-edited-file.js`. The script runs `eslint --fix` on the edited `.js` file. If errors remain, it exits 2 so Claude sees ESLint's output and fixes the file right away instead of CI catching it later. PostToolUse is the right event because there's nothing to lint until the file is written. I triggered it on purpose. A redundant `!!(!!x)` was silently auto-fixed (exit 0). An undefined variable returned exit 2 with the `no-undef` error. A Markdown file was skipped.

## Headless run
I ran the `/review` command headless against this branch: a single, read-only task that's useful to run unattended (for example as a pre-PR check).
```
claude -p "/review" \
  --allowedTools "Read" "Grep" "Glob" "Bash(git diff:*)" "Bash(git log:*)" "Bash(git status:*)" "Bash(npm test)" "Bash(npm run lint)" \
  --max-turns 20
```
`Read`, `Grep` and `Glob` let it read the code and conventions. The three `git` patterns cover exactly the read-only git commands the review uses: log, diff and status, with no commit, push, checkout or reset. `npm test` and `npm run lint` are the two checks it runs, matched exactly, so no other npm scripts or installs. There's no `Edit`, `Write`, other `Bash`, network or MCP tool, so it can report but never change the repo, and in `-p` mode anything not pre-approved is refused rather than prompted.

**Result:** PENDING
