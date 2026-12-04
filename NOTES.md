# Notes: wiring Claude into the Course API

## Server (MCP)
I connected the credential-free **fetch** server (`uvx mcp-server-fetch`) at project scope in `.mcp.json`, so anyone who clones the repo gets it. It's useful here because this API is plain Express 4, so the official Express and body-parser docs are the reference that settles how things actually behave. `.claude/settings.json` allows only `mcp__fetch__fetch`, the server's single read-only tool, rather than the whole server. I used it to read the `express.json()` reference. The docs showed that a missing or non-JSON body is safe (`req.body` becomes `{}`), but malformed JSON goes down a separate error path. Testing that path showed the API returned an HTML stack trace instead of `{ "error": ... }`. That led to the JSON error handler in `server.js`, along with a test and a docs entry.

## Skill
`.claude/skills/add-api-endpoint` captures the five-file routine every endpoint here repeats: store helpers in `db/store.js`, a route file, the mount in `server.js`, tests, and `docs/api.md`. It also spells out the conventions: 400/404 handling, the `{ error }` shape, and 201 on create / 204 on delete. The description starts with the action ("adding or changing an HTTP endpoint") and quotes the ways people actually ask for it ("add a products endpoint", "add DELETE /users/:id"). It also names what it is *not* for (refactors, lint fixes, README/config edits), so it doesn't fire on every edit to a `.js` file. Claude Code discovers it as a project skill. To check that it triggers, run a prompt that doesn't name it ("Add a way to delete a user.") with `--output-format stream-json` and look for `"skill":"add-api-endpoint"`.

## Command
`/review [base-ref]` (`.claude/commands/review.md`) reviews a branch against the CLAUDE.md conventions before a PR. It scores 9 checks pass/fail/n/a with `file:line` fixes, runs the same lint and test steps CI does, and replies with a verdict. It's worth a shortcut because it's the prompt I'd otherwise retype before every PR. Its `allowed-tools` are limited to read-only git, lint and test, so it runs without permission prompts and can't edit anything. The first run changed the prompt: it missed an undocumented app-wide behavior change, so checks 7–8 now cover middleware and error handlers too. It also now fails only on what the diff changes.

## Hook
A **PostToolUse** hook (it reacts after the edit rather than preventing it) with matcher `Edit|Write|MultiEdit` runs `.claude/hooks/lint-edited-file.js`. The script runs `eslint --fix` on the edited `.js` file. If errors remain, it exits 2 so Claude sees ESLint's output and fixes the file right away instead of CI catching it later. PostToolUse is the right event because there's nothing to lint until the file is written. I triggered it on purpose. A redundant `!!(!!x)` was silently auto-fixed (exit 0). An undefined variable returned exit 2 with the `no-undef` error. A Markdown file was skipped.

## Headless run
I ran `claude -p` to close the test gap `/review` noted: the 404 tests asserted only the status, and nothing tested a missing email on POST.

```
--allowedTools "Read" "Edit(tests/**)" "Bash(npm test)" --max-turns 15
```

`Read` lets it look up the route's exact error messages. `Edit(tests/**)` lets it change existing test files and nothing else, so no `Write` for new files and no access to `routes/`, `server.js` or `.claude/`; it can't change the code under test to make a test pass. `Bash(npm test)` is the one command it needs to prove the change. No git, installs, network or MCP tools, and in `-p` mode anything not pre-approved is refused rather than prompted. Result: only `tests/users.test.js` changed (three assertions, one new test), and 7/7 tests and lint pass.
