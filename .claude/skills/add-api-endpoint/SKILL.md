---
name: add-api-endpoint
description: Use when adding or changing an HTTP endpoint in this Express API — a new resource (e.g. "add a products/orders/posts endpoint"), or a new route/verb on an existing one (e.g. "add DELETE /users/:id", "support PATCH on users"). Covers the store helper, route file, server.js mount, tests and docs/api.md together. Not for edits that don't add or change an endpoint (refactors, lint fixes, README or config changes).
---

# Adding an endpoint to the Course API

Every endpoint in this repo is built the same way, across five files. Do all
five in one change, in this order. Match the existing `users` resource exactly;
read `routes/users.js`, `db/store.js` and `tests/users.test.js` first if you
haven't this session.

## 1. Data helpers — `db/store.js`
All state lives here; routes never hold data.
- Add a module-level array and its own `nextId` counter (e.g. `let products = []; let nextProductId = 1;`).
- Seed two realistic records inside `seed()` so `reset()` restores them.
- Add plain functions named `list<Things>`, `get<Thing>(id)`, `create<Thing>(fields)`, `update<Thing>(id, fields)`, `delete<Thing>(id)` — only the ones the endpoint needs.
  - `get`/`update`/`delete` return `undefined` (delete: `false`) when the id doesn't exist; never throw.
  - `update` only overwrites fields that are `!== undefined`.
- Export them from the `module.exports` object.

## 2. Route — `routes/<resource>.js` (plural, lowercase)
One file per resource, exporting an `express.Router()`.
```js
const express = require('express');
const store = require('../db/store');

const router = express.Router();

// GET /products/:id — fetch one product, or 404 if it doesn't exist.
router.get('/:id', (req, res) => {
  const product = store.getProduct(Number(req.params.id));
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }
  return res.json(product);
});

module.exports = router;
```
Rules:
- Paths are relative to the mount (`'/'`, `'/:id'`), with a `// METHOD /path — what it does.` comment above each handler.
- Convert ids with `Number(req.params.id)`.
- Validate input in the route, before calling the store: missing/invalid body → `400`.
- Missing record → `404`.
- **Every error is JSON `{ error: 'message' }`** — short, sentence case, no trailing period (`'name and email are required'`, `'User not found'`). Never `res.send` a string or `res.sendStatus`.
- Status codes: `200` read/update, `201` + the created record on create, `204` with no body on delete.
- Always `return res...` in early exits.

## 3. Mount — `server.js`
`require` the router next to the others and mount it under its base path, after `app.use(express.json())` and **before** the malformed-JSON error handler:
```js
const productsRouter = require('./routes/products');
app.use('/products', productsRouter);
```

## 4. Tests — `tests/<resource>.test.js`
Node's built-in runner + supertest, same header as `tests/users.test.js`:
```js
const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../server');
const store = require('../db/store');

test.beforeEach(() => store.reset());
```
- Flat `test('METHOD /path does X', async () => { ... })` calls — no `describe`.
- For each endpoint: one happy-path test, plus one test per error branch (each `400` and the `404`), asserting `res.status` and, for errors, `res.body.error`.
- Use `assert.equal` / `assert.deepEqual` / `assert.ok`.

## 5. Docs — `docs/api.md`
Add a `## <Resource>` section (or a `###` entry under the existing one) matching the Users section: a JSON example of the record shape, then one `### METHOD /path` heading per endpoint stating the body it takes and every status it can return.

## Finish
Run `npm test` and `npm run lint`; both must pass before you report done.
