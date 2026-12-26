# Testing

What to test and how — binding for any test work in this repo, whether test-first
(`/mattpocock-skills:tdd`) or backfilling missing coverage (`/test`).

Setup: `vitest`. Run `pnpm test` (once) or `pnpm test:watch`. Tests live in
`test/unit/`.

`pnpm typecheck` covers everything under `test/`, browser checks included, with the compiler
settings of the server code (`test/tsconfig.json`). `vitest` does not check types, so run both.

## What to test

Test **behaviour through the public interface** — not private functions, not the
shape of data structures. A test should survive an internal refactor.

Two patterns:

- **Pure utils** (`server/utils/`, `shared/utils/`) — pure-function tests, input
  → output. State machines, deadline checks, diff detection, data mapping (e.g.
  LADV-response normalisation), Zod schemas, business rules.
- **Persistence modules** (`server/registration/`, `server/events/`,
  notification logic) — tested through the **public module API**, not via direct
  Drizzle queries in the test. Use `createTestDb()` from
  `test/helpers/test-db.ts`: a libsql in-memory DB per test, all migrations
  applied, isolated. This is **not a mock** — it is a real DB, and internal
  collaborators are not mocked. Template: `test/unit/infra/test-db.smoke.test.ts`.

## What not to test

Nitro event handlers / API routes, Vue components (except email templates), Nuxt composables,
static display details (badge colours, fixed labels). Text that depends on state or data is logic: it
lives as a pure function in `shared/utils/` and is tested, exact wording included.

This is **architectural, not a shortcut**: logic lives deliberately in modules and
utils; handlers and composables are thin adapters with nothing testable.

**Drift rule:** real logic found in a handler or composable (state machine,
deadline check, diff, non-trivial transform) is an *extraction* signal, not a test
signal. Move it to `server/utils/`, `shared/utils/` or the owning module, then
test it there. The handler/composable stays thin.

## How persistence modules get the DB

Persistence modules **never import `hub:db` directly**. They take the Drizzle DB as
their **first parameter** (`db: AppDb`), where `AppDb = typeof hubDb` (declared in
`server/registration/persistence.ts`; declare the same `type AppDb = typeof hubDb`
locally in a new module area). The API handler injects the real DB from `hub:db`;
the test injects the in-memory `createTestDb()` instance. Same code path, no mock —
this dependency injection is the whole reason the module is testable.

```ts
// module — server/<area>/<thing>.ts
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
type AppDb = typeof hubDb
export async function buildOverview(db: AppDb) { /* real Drizzle queries */ }

// handler — thin adapter, no logic
import { db } from 'hub:db'
export default defineEventHandler(() => buildOverview(db))

// test — real DB, public API
const { db } = await createTestDb()
expect(await buildOverview(db)).toEqual(/* … */)
```

## Conventions

- Layout mirrors the source tree: `test/unit/server/registration/…`,
  `test/unit/server/utils/…`, `test/unit/shared/utils/…`, `test/unit/infra/…`
- Import modules via the `~~` alias (`~~/server/registration`,
  `~~/shared/utils/registration/registration`); defined in `vitest.config.ts`.
- Import test helpers relatively (`../../../helpers/test-db`,
  `../../../helpers/notification-jobs`).
- Members come from `seedUser(testDb, values?)` (`test/helpers/seed-user`): active, no role,
  unique email, returns the ID. `values` overrides any column; a role goes into
  `rolesOverride`, never into the dead column `role`. Pass every value the test relies on.
- Actors are one file per module: `test/helpers/event-actors` (`selfActor`, `adminActor`),
  `registration-actors` (`selfActor`, `adminActor`), `thread-actors` (`selfActor`,
  `boardActor`, `coachActor`).
- `test/setup.ts` stubs Nuxt auto-imports globally — no per-test stubbing needed.
- Notification emails are rendered in `vitest` with the real templates: `renderEmailComponent` is
  stubbed by `test/helpers/render-email.ts` and rejects props a template does not declare. A new
  notification type needs an entry in `EXAMPLES` and `WORDINGS` (subject and push) in
  `test/unit/server/notifications/render-email.test.ts`, and a row and a trigger in
  `delivery-matrix.test.ts` (who gets it on which channel); the typecheck asks for all but the row.
- `describe`/`it` names in English, phrased as behaviour ("user can …"), not as
  implementation.

## Browser checks

`test/browser/` drives a production build in Chromium via Playwright, separate from
`pnpm test` and not part of CI. It covers what `vitest` deliberately leaves out.

- **`vitest`**: logic, rules, persistence. Always the first choice.
- **Browser check**: hydration, navigation and Back, focus, sheets, layout at 360 px,
  polling. Use it when a ticket changes pages or components.
- **Real phone** (the user): on-screen keyboard, push, installed app.

```bash
pnpm browser:build            # production build of the working tree (~50 s), after every code change
pnpm browser:test             # the four permanent flows
pnpm browser:run 424-bubbles  # throwaway script .browser/scripts/424-bubbles.ts
pnpm browser:serve            # server in the foreground, to click around; Ctrl+C ends it
```

`test`, `run` and `serve` each start their own server with a fresh, seeded database and
stop it again. Default port is 4180. For a second run at the same time, from this
checkout or another worktree: `BROWSER_PORT=4181 pnpm browser:run …`. One build serves
all ports. If the code changed since the build, the run prints `ACHTUNG`.

**Ticket scripts are never committed.** They live in `.browser/scripts/`, screenshots in
`.browser/shots/`, traces of failed tests in `.browser/results-<port>/`, server log and
mails in `.browser/run-<port>/server.log`. All of `.browser/` is ignored by Git. The
four flows in `test/browser/flows/` stay four: adjust them when behaviour changes, do
not add one per feature.

```ts
import { db, eventPath, expect, PEOPLE, schema, shoot, shootAll, test, visit } from '../../test/browser/harness.ts'

// Tests of a script run in parallel, up to three at a time.
test('own comment', async ({ openAs }) => {
  const page = await openAs('member') // 360 px, dark; { width: 1280, colorScheme: 'light' } to change
  await visit(page, `${eventPath('ladv')}/kommentare`) // waits for hydration
  await expect(page.getByRole('textbox', { name: 'Kommentar' })).toBeVisible()
  await shoot(page, '424-chat', { fullPage: false })
})

test('final screenshots', async ({ openAs }) => {
  // 360 px and desktop, dark and light: four files
  await shootAll(openAs, 'member', '424-chat', page => visit(page, `${eventPath('ladv')}/kommentare`), { fullPage: false })
})
```

- People, events and posts: `PEOPLE`, `EVENTS`, `POSTS` in `test/browser/seed.ts`. All
  data is invented; keep it that way. `openAs('guest')` is not logged in.
- `db` and `schema` read and change the test database. Parallel tests share it, so let
  each one change its own people and events.
- Console errors and hydration mismatches fail the test on their own. Expected ones:
  `ignoreProblems(/pattern/)` from the test arguments.
- Find elements by role and label, wait for states (`expect(…).toBeVisible()`), never
  for fixed times, and do not assert pixel sizes in the permanent flows.
- Nothing leaves the machine: `.env` and shell variables are not read, the server can
  only connect to localhost, mails go to the log. Turnstile is faked.
- The build uses Nitro's Node preset with SQLite, not Cloudflare. D1 limits and Worker
  behaviour are not covered.
- Chromium missing: `pnpm exec playwright install chromium`. Emojis show as boxes:
  `sudo apt install fonts-noto-color-emoji`.
