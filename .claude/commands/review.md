---
description: Review changes against the Course API conventions (CLAUDE.md) before a PR
argument-hint: "[base ref — defaults to origin/main]"
allowed-tools: Bash(git diff:*), Bash(git log:*), Bash(git status:*), Bash(git merge-base:*), Bash(npm test), Bash(npm run lint), Read, Grep, Glob
---

Review the changes on this branch against this project's conventions. Do not edit any files — report only.

## 1. Scope the change
Base ref: `$ARGUMENTS` — if that is blank, use `origin/main`.
- Run `git log --oneline <base>..HEAD` and `git diff <base>...HEAD --stat`, then read the full diff (`git diff <base>...HEAD`).
- Also run `git status --short`. If it lists anything, review those changes too and say so in the verdict:
  - staged changes: `git diff --cached`
  - unstaged changes: `git diff`
  - untracked files (`??`): `git diff` doesn't show these, so Read each one in full.
- Read any touched file in full where the diff alone doesn't show enough context.
- Judge only what this diff adds or changes. Problems in untouched code are not fails — mention them under *Nice to have*.

## 2. Check every item
For each, answer **pass**, **fail**, or **n/a**. On a fail, cite `file:line` and give the one-line fix.

1. **One route file per resource** — new endpoints live in `routes/<resource>.js` exporting an `express.Router()`, mounted in `server.js` under their base path (before the malformed-JSON error handler).
2. **Data goes through `db/store.js`** — no arrays, maps, counters or other state held in a route file; new store helpers are exported and seeded so `reset()` restores them.
3. **Validation in the route** — bad or missing input returns `400` before the store is called; ids parsed with `Number(req.params.id)`.
4. **404 on a missing record** — every lookup by id handles the not-found case.
5. **Error shape** — every error response is `res.status(...).json({ error: '...' })`. Flag any `res.send('...')`, `res.sendStatus(...)`, thrown error that reaches Express's HTML handler, or a different key (`message`, `err`).
6. **Status codes** — `201` with the record on create, `204` with no body on delete, `200` otherwise.
7. **Tests** — each new or changed endpoint, and any app-wide behavior change (middleware, error handlers), has a happy-path test and one per error branch in `tests/`, using `node:test` + supertest with `store.reset()` in `beforeEach`.
8. **Docs** — `docs/api.md` describes every new or changed endpoint, including its error statuses, and any app-wide behavior a client can see (e.g. a new error response).
9. **Secrets and config** — no keys or tokens in committed files; `.mcp.json` uses `${VAR}` for any secret; `.claude/settings.local.json` is not committed.

## 3. Run the checks
Run `npm run lint` and `npm test` (the same steps CI runs) and report pass/fail with the first failure, if any.

## 4. Report
Reply in this shape and nothing longer:

**Verdict:** Ready / Needs changes — one sentence why.

| # | Check | Result | Notes |
|---|-------|--------|-------|

**Must fix** — numbered list of fails, most serious first (omit if none).
**Nice to have** — optional suggestions outside the checklist, at most three (omit if none).
