# AGENTS.md — hectors-recipes

> Read the root [AGENTS.md](../../AGENTS.md) first. This file only covers app-specific context

## Overview

Simple recipes app with auth and database. Keep the clean architecture structure, but prefer the simplest implementation that satisfies the feature. Canonical pattern reference: [../../docs/clean-architecture.md](../../docs/clean-architecture.md).

The meal planner is built (MVP): shared recipe books, weekly meal plan, grocery list, cook mode. The spec and its "As built" notes are in [docs/meal-planner-spec.md](docs/meal-planner-spec.md). A UX pass to get it ready for a small group is tracked in [docs/ux-plan.md](docs/ux-plan.md): read its Status block before starting any of its tasks.

## Stack

- Next.js 16, React 19, Tailwind CSS, shadcn/ui
- Neon Postgres via `@neondatabase/serverless`, Drizzle ORM, generated migrations in `db/migrations/`
- Auth via `@neondatabase/auth` (Better Auth powered)
- DI via `@evyweb/ioctopus`

## Architecture

```
app/
  (api)/api/           # Route handlers: auth/[...path] (Neon Auth's endpoints) and realtime/token (the live-updates pass)
  (auth)/              # Signed out: welcome/ (logo, produce row, Create account / Sign in; names the
                       # space when arriving from an invite) and auth/[path]/ (Neon's forms, full-screen)
  (main)/              # Signed-in app: header + bottom tab bar (layout.tsx)
    (library)/page.tsx # Library: ?book= (default: your default book, else All recipes when in 2+ books; `all` = every book, cards name their book), ?q= search (narrows as you type, P10.4), ?sort= and ?group= (one Sort and group control: Recently viewed by default, per person (D106), Saved first, A to Z; or by meal, cuisine or diet; D57, D80), ?saved=1 and ?tag= chips, book switcher.
                       # In a route group only so its card-grid loading.tsx doesn't cover every page under (main)
    recipes/[id]       # A recipe (reading surface); new and edit live in (form)
    books/             # Your recipe books, the Default book picker (All recipes or a book), create; books/[id]/copy = bulk copy ("merge")
    spaces/[id]/settings  # Any space type: rename, invite links, members/roles, leave, delete
    join/[token]       # Invite preview + explicit Join button
    plan/              # Week view: ?week= (any date → its Monday), ?plan=, ?show= (cook or eat days, D93); cook and eat rows (PlanWeek), then the grocery box (D50); Clear meal plan in the ⋯ sheet (D91)
    groceries/         # A plan's grocery list: ?plan=, ?group=recipe (By recipe, D60), add box, "Got it" section, clear checked, Copy groceries and Clear groceries in the ⋯ sheet (D94, D52); live (LiveList), refresh every 60s as a safety net
    account/[path]/    # Neon Auth account views; settings adds our Appearance card (light/dark/system)
  shared/[token]/      # A recipe's view-only public link (docs/ux-plan.md D98, D99): signed out, the recipe to read and scale with
                       # Create account and Sign in; signed in, a redirect to the recipe. The proxy lets it through signed out
  (cook)/recipes/[id]/cook/  # Cook mode: own layout (no header/tab bar), one screen at a time (Gather, then each step, the last one finishing; D63, D95), large type, wake lock
  (form)/recipes/new    # How to add one (docs/ux-plan.md D34): by link or text (new/link, D73), by photo or file (new/photo, D53, D74), or manually (new/manual, the form)
  (form)/recipes/new/manual, (form)/recipes/[id]/edit  # Add/edit a recipe: full-screen, with `TopBar` (Cancel, title, Save)
  _components/         # header, bottom-nav, recipe-card, recipe-form (+ ingredient-rows, step-rows, row-sheet),
                       # scaled-ingredients, markdown, delete-recipe-button, library-filters + library-results, appearance-card,
                       # logo (generated), produce-tile
  _lib/                # auth client, current-user, load-recipe (404 on unknown ids), load-books, load-plans (Plan and Groceries),
                       # use-wake-lock, use-swipe (a sideways swipe, for the week and cook mode), go-back (whether there's a page to go back to, D105),
                       # space-href, app-icon (drawing for all generated icons)
  manifest.ts, apple-icon.tsx, pwa-icon/[size]/  # install to home screen; paths bypass auth in proxy.ts
  error.tsx, not-found.tsx; loading.tsx per page shape: (main)/ is the general one, (library)/, plan/, groceries/, recipes/[id]/ have their own; (form)/ and cook mode have theirs
  _providers/          # Providers: @repo/ui ThemeProvider. AuthProvider (Neon's sign-in kit) wraps only the
                       # sign-in and account pages, in their own layouts (docs/ux-plan.md D102)
  actions/             # Server actions per domain: grocery, import, plan, recipes, spaces; shared.ts holds their helpers (not "use server")

src/
  entities/
    errors/common.ts   # includes RecipeReadError (reason: no-recipe-found | budget-paused | daily-limit | service-unavailable) and PageFetchError
    models/            # space, recipe, recipe-ingredient, recipe-step, recipe-draft, plan-entry, grocery-item, user, session, transaction, logger
    ingredient-line.ts # best-effort parser: raw line -> { quantity, unit, name }
    ingredient-item.ts # itemizeLine: typed line -> { quantity, unit, name, note, optional, catalogName }
    step-text.ts       # stepsFromMarkdown: markdown steps (pasted, or an Obsidian note) -> step texts;
                       # withSections (a heading step -> the section of the steps after it), stepGroups (for display)
    step-ingredients.ts # the lines a step uses, by their names in its text (cook mode)
    itemizing-check.ts # holds AI line fields and timers to the line's own words (D30)
    aisles.ts          # the fixed aisle list (D25), groupByAisle, stackLikeItems (like items together, D61)
    aisle-guess.ts     # guessAisle: the aisle an item's words say when the catalog has none (D112)
    ingredient-text.ts # pasted ingredient text -> lines ("Section:" lines, pasted Obsidian lists)
    editor-rows.ts     # the recipe editor's rows: from stored lines or pasted text, to what's saved
    library.ts         # library search (searchRecipes), tag list, order (orderRecipes), grouping (groupRecipes)
    week.ts            # date-only helpers ("YYYY-MM-DD", UTC math), PLAN_TIME_ZONE = America/New_York
    meal-days.ts       # a meal's cook and eat days: moveCookDay, toggleEatDay, mealsOnDay, mealDaysText
    scaling.ts         # servings scaling + kitchen-friendly fractions
    grocery-merge.ts   # merge/skip/insert rule, planGroceryBatch (merges within a batch too), merged-line text
    grocery-by-recipe.ts # the list by recipe (groupByRecipe), a recipe's share of an item as text (shareText)
    grocery-cleanup.ts # Clean up's rules (D107-D111): the AI's answer schema, learnedFacts, itemParts, planCleanUp, canCleanUp, canUndo
    units.ts           # the one place units convert and add up (D108): volume and weight by fixed factors, the rest by an ingredient's conversions
    realtime.ts        # planChannel: a plan's live-updates channel
    recipe-page.ts     # recipeFromPage: a page's schema.org Recipe data -> draft, without AI
  application/
    repositories/      # interfaces: spaces, recipes, plan-entries, grocery-items, recipe-reads, bookmarks
    services/          # interfaces: authentication, logger, transaction-manager, realtime, recipe-reader, recipe-page-fetcher
    use-cases/         # by domain: spaces/ (with the access helpers require-space-role, require-owner), recipes/, plan/, grocery/, realtime/
  interface-adapters/
    controllers/       # same domains as use-cases/
  infrastructure/
    repositories/      # base, then one per interface (+ mock each); neon-auth-users (member names, read-only)
    services/          # neon-auth, transaction-manager, console-logger, ably-realtime, ai-gateway-recipe-reader + ai-gateway-grocery-cleaner + ai-gateway-models,
                       # http-recipe-page-fetcher + public-address (+ mocks)

di/
  container.ts, types.ts
  modules/             # authentication, logger, transaction, realtime, recipe-reader, spaces, recipes, plan, grocery

db/
  schema.ts, index.ts
  migrations/          # drizzle-kit generated SQL (+ custom 0000 dropping pre-spaces tables)

lib/
  auth/server.ts, logger.ts

service-worker/        # rules.ts, handlers.ts, worker.ts: the phone's saved copies (see Saved copies below)

scripts/
  build-service-worker.ts       # builds public/sw.js before next build
  seed-from-obsidian.ts         # one-off vault import; dry run by default, --commit --email=<account>
  lib/parse-obsidian-note.ts    # note -> recipe (frontmatter, sections, NYT clippings)

tests/                 # bun:test; mirrors the source tree (see Testing)

proxy.ts
```

## Data Model

Full rationale in the spec. Summary:

- **`spaces`**: anything shareable. `type` is `'recipe-book' | 'meal-plan'`. There's no separate grocery list: a plan's list is part of the plan and shares its members (`docs/ux-plan.md` D13; migration 0003 moved the old lists' items onto their owners' plans). `auto_name` (migration 0019, docs/ux-plan.md D83) marks a personal book or plan still carrying the name it got at sign-up: every read in `SpacesRepository` shows it as `personalSpaceName` of its owner's current name (`OWNER_NAME`, from `neon_auth.user`), and `rename` clears it. The stored `name` is the fallback.
- **`space_members`**: `(space_id, user_id)` with `role` `'owner' | 'editor' | 'viewer'`. Exactly one owner per space (partial unique index).
- **`space_invites`**: link tokens carrying a role (used from increment 5).
- **`recipes`**: live in a `recipe-book` space. `created_by` is the author only; access comes from the space. `tags text[]`, optional `time_minutes` / `yield_servings`, `external_ref` for imports, and an optional `video_url` (migration 0017, docs/ux-plan.md D81), shown in the photo's place. `share_token` (migration 0020, D98, unique) is its view-only public link while it's on: 18 random bytes in base64url, made by `setShared` on turning on, kept while on, and null when off. `recipeColumns` leaves it out, so no `Recipe` carries it: `getRecipe` reads it for editors only (`shareToken`).
- **`recipe_ingredients`**: PK `(recipe_id, position)`. Itemized (ux-plan D23): `quantity`, `unit`, `name` as written, `note` (prep or a swap; shown on the recipe, left off the grocery list), `optional`, and `ingredient_id` into the catalog. `raw` keeps the original line for reference. Any of the itemized fields may be null.
- **`recipe_steps`**: PK `(recipe_id, position)`, `text`, an optional `timer_minutes` (D24), and an optional `section`, the heading over it and the steps after it that share it (D35, migration 0008). Saving replaces a recipe's steps. They replaced the markdown `instructions` column (migration 0007).
- **`ingredients`**: global catalog, unique name, and an `aisle` from the fixed list in `src/entities/aisles.ts` (D25). What Clean up learned (migration 0022, docs/ux-plan.md D108, D109), written only by Clean up: `same_as_id` (the ingredient it's the same thing to buy as, one step only, never itself), `shopping_unit` (a unit or `each`) and `conversions` (jsonb: what one of another unit is in the shopping unit).
- **`plan_entries`** / **`grocery_items`**: both in `meal-plan` spaces; a plan's `grocery_items` are its grocery list. A plan entry is a meal (docs/ux-plan.md D38): one cooking of a recipe, with its cook day (the column is still called `date`; `cookDate` in code), its eat days (`eat_dates`, sorted, at least one (a check since 0010), none before the cook day) and `cooked` (D39).
- **`grocery_item_recipes`**: which recipes a grocery item is for (migration 0014, docs/ux-plan.md D59), keyed by `(item_id, recipe_id)`, with `quantity`, that recipe's share of the item's amount, and `link_order` (an identity, migration 0015), the order links were made in. Both keys cascade, so deleting a recipe keeps its items. `grocery_items.source_note` was dropped in migration 0023 (L8), two deploys after it was last used.
- **`recipe_bookmarks`**: a person's saved recipes (migration 0016, docs/ux-plan.md D77), keyed by `(user_id, recipe_id)`, gone with the recipe. Anyone who can open a recipe can save it, so the use case checks only that the recipe exists. Saving twice keeps the first save's time.
- **`activity_events`**: what people do in the app (migration 0021, docs/ux-plan.md D106), one row per event, never updated: `user_id`, `type`, an optional `recipe_id` and `space_id` (each cascades), `details` jsonb and `occurred_at`. The kinds are `ACTIVITY_TYPES` (`src/entities/models/activity-event.model.ts`), each with its details' Zod schema and its repeat window; `type` has no check constraint, so a new kind needs no migration. The library's Recently viewed is the latest `recipe-viewed` per recipe (`recentRecipeIds`). It replaced a list kept in the browser (D76).
- **`grocery_cleanups`**: each Clean up of a plan's list (migration 0022, docs/ux-plan.md D107, D110), with the plan's `(space_id, space_type)` like `grocery_items`: what was sent to the AI and its answer, the model, the instructions' version, tokens and time, the list still to buy `before` and `after`, and `undone_at`. Every run that asks the AI has a row, a failed one too: `outcome` is `applied` or why not (migration 0023), and a failed run's `answer` and `after` may be null. Undo restores `before`; the latest applied row decides whether Clean up can run again.
- **`user_settings`**: one row per person, `default_plan_id` / `default_book_id` (FKs to `spaces`, set null when the space is deleted). No default book means All recipes.
- **`recipe_reads`**: one row per AI read of a recipe (migration 0012): `user_id`, `kind` (`'image' | 'text' | 'document'`) and `created_at`, indexed on `(user_id, created_at)`, for the daily limit (`DAILY_RECIPE_READS`, docs/ux-plan.md D48). `count` gives the reads in the window (`readWindowStart`), and `IGetReadsLeftController` the reads left, which the import screens show before a read. No space columns: the limit is per person.
- **`tags`**: the tag catalog (migration 0013, docs/ux-plan.md D55): `name` (the key, as `recipes.tags` stores it) and `category` (`'meal' | 'cuisine' | 'diet'`). Only a tag with a group has a row, so there's no row to add when a recipe gets a tag without one; saving a recipe adds one for a new tag given a group in the form (`addGroups`, which never changes a tag's existing group). Shared by everyone, like `ingredients`. Migrations 0013 and 0018 ("meal prep", D78) fill it with `STARTING_TAGS` (`src/entities/models/tag.model.ts`), and a test checks the two agree. A tag added to `STARTING_TAGS` needs a migration that inserts it.

Content tables carry `(space_id, space_type)` with a composite FK to `spaces(id, type)` plus a check on `space_type`, so the database itself rejects a recipe in a meal plan. User ids are Neon Auth `neon_auth.user.id` uuids, with no FK into the managed `neon_auth` schema.

Stored enum-like values are readable on their own (`recipe-book`, not `book`); keep that convention for new columns.

## Data Flow

1. **Read**: `page.tsx` -> `IEnsurePersonalSpaceController` -> `IGetRecipesController` -> use case -> repository -> DB
2. **Write**: form action -> `app/actions/<domain>.ts` -> controller -> use case (in a transaction) -> repository -> DB -> `revalidatePath` (and `redirect` when the action leaves the page, as a recipe's create, update and delete do)

## Cache Components

Next.js Cache Components is on (`cacheComponents` and `partialPrefetching` in `next.config.ts`; docs/ux-plan.md Phase 28).

- `export const dynamic`, `revalidate` and `dynamicParams` fail the build. A page that reads the session, its address or the database in its body has a `loading.tsx` in its own folder, so the prerendered shell is the layout and the skeleton, and the page streams in after. One at `(main)` or `(form)` isn't enough: a tap between two pages re-renders only below the layout they share, so it covers a page load but not that tap. The general shapes are `PageSkeleton` and `FormSkeleton` (`app/_components/page-skeletons.tsx`). Books needs none: it reads only through a private cache (below).
- `next dev` checks every page as it loads (Next.js's instant-navigation validation) and logs what would hold up a tap into it: a read outside `<Suspense>`, or the clock while prerendering. A new page loads clean in dev, on a page load and on a tap from another page.
- A page without a `loading.tsx` puts what it reads at request time (the session, `searchParams`, the database) inside `<Suspense>`: Welcome's invite note and buttons, the auth pages' form.
- A page that signed-out visitors open (the auth pages, a shared recipe) waits on `connection()` before it reads the session. Without it, a prefetch or a prerender of the page starts Neon's session fetch, which fails and logs once that render ends: production logged it from the auth pages (checked 2026-11-20, [the lesson](../../docs/solutions/runtime-errors/partial-prefetching-runs-page-reads-that-fail-in-production.md)). Signed-in pages don't: `connection()` blocks prefetches too, and the Recipes tab is prefetched on purpose (D87). In tests, the preload's `connection` goes on at once.
- The auth and account pages prerender Neon's view paths (`AUTH_PATHS`, `ACCOUNT_PATHS` in `app/_lib/auth-paths.ts`), and any other path is `notFound()`. On the auth pages that's a 404: they check the path before anything streams, and opt out of instant navigation for it (`export const instant = false`, the only route that does). An account page sits under its skeleton, which starts the response first, so an unknown one shows Not found with a 200 and a `noindex` tag, as an unknown recipe id does (Next.js's `loading.md`, Status codes).
- A component in a layout that reads the address (`usePathname`) sits inside `<Suspense>`, as pages with `[id]` or `[token]` don't know it while prerendering: `BottomNav` starts with no tab lit.
- The clock (`new Date()`, `Date.now()`) and `crypto.randomUUID()` fail the build if they run while a page prerenders. Each page reads the session first, which ends its prerender, so `todayIn` and the editor's row keys run at request time; keep that order. Reading the address first isn't enough: a prefetch knows the address and runs on to the clock (Meal plan did).
- `next build` prints no errors (2026-11-20). Neon's "Cookie validation error" or "Failed to get session" in its output means a page started a session read that the build cut off: give it `connection()` first, as the shared recipe page has. `experimental.hideLogsAfterAbort`, which hid those lines, was dropped then.
- `next build` needs the auth env vars present (`lib/auth/server.ts` throws at import without them), but nothing at build time reaches Neon or the database, so placeholder values build. From a Claude Code session, the build can't fetch the two Google fonts inside the sandbox, even with `fonts.googleapis.com` and `fonts.gstatic.com` allowed (2026-11-10, again 2026-11-20). Outside the sandbox it builds (2026-11-20), with placeholder `DATABASE_URL`, `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET` set on the command, which win over `.env`'s. `.claude/launch.json`'s `hectors-recipes-prod` then serves that build with `.env`'s values, like the dev server.
- Next.js keeps the last three pages you left alive but hidden (React's `<Activity>`), so Back finds them as you left them (docs/ux-plan.md D88). Scroll, the library's search and the grouping stay; anything you open goes:
  - A sheet, dialog or ⋯ holds its open state in `useState` (not Base UI's) and calls `useClosesOnLeave` (`app/_lib/use-closes-on-leave.ts`) to close it, putting the key it returns on its `Drawer` or `Dialog`. A sheet whose parent holds the state closes with `onOpenChange(false)`. A new one does the same, with a screen test inside `<Activity>`.
  - It closes as you leave (a tap on a link, Back or Forward), not as the page hides: React holds a hidden page's updates until it shows the page again, so a sheet closed then is still on screen for a moment after you're back. The key unmounts the sheet at once, because the next page can hide it before its closing animation runs. Next.js's "Preserving UI state" guide closes in a `useLayoutEffect` cleanup, which here lands only after you're back (checked in the browser, 2026-10-08); the hook keeps that cleanup as the fallback for leaving another way, such as a save that redirects.
  - The recipe form and the two imports sit in `FreshEachVisit` (`app/_components/fresh-each-visit.tsx`, keyed on `useRouter().bfcacheId`): a link or a redirect starts them over, and Back keeps what was typed. In tests, `nextState.visit` is that id; set a new one for a fresh arrival.
  - Effects need nothing: React runs their cleanups when it hides a page and runs them again when it shows it (`LiveList` reconnects). Something that keeps going while hidden, like a playing video, stops in `useClosesOnLeave`.
- The library, Books and a recipe's page are kept in the phone's memory for 5 minutes (docs/ux-plan.md D87). Each reads everything through one loader beside it (`loadLibrary`, `loadBookList`, `loadRecipePage`) with `'use cache: private'` and `cacheLife({ stale: 300 })`. A read outside the loader loads after the tap.
  - Never on the shared helpers (`loadBooks`, `loadRecipe`): the edit form, Copy recipes and the new recipe form read fresh, so a save can't undo someone's newer edit.
  - A Server Action that changes what they show calls `revalidatePath`, which empties the browser's cache, so your own change shows at once. Someone else's can take 5 minutes.
  - No plain `'use cache'` (stored on the server) around anything that depends on who's signed in. Only the Recipes tab's link has `prefetch={true}`: one request per link on screen.
  - In tests, the preload's `cacheLife` does nothing, so every call reads afresh. `tests/flows/instant.flow.ts` checks the Recipes tab with `@next/playwright`'s `instant()`. A page opened again within 5 minutes shows at once only in a production build (`next dev`, which the flows run on, fetches it again), so check that by hand on `next start`.

## Saved copies (the service worker)

The phone keeps a copy of each page you read, and the next open shows it at once while the page brings itself up to date, with no sign (docs/ux-plan.md P31.2, D103). Written by hand, not Serwist: its Turbopack route is for apps without Cache Components.

- `service-worker/rules.ts` decides each request: a saved page (the library, Meal plan, Groceries, Books, a recipe, cook mode), a build file under `/_next/static`, a way out (`/welcome`, `/auth/sign-out`, which deletes the saved pages), or the network for everything else: every RSC request, server action and API call, the forms (they read fresh, D87), sign-in and Account. A new page you read goes in `SAVED_PAGES`; a new form stays out.
- `service-worker/handlers.ts` answers: a saved page at once, with `data-saved-copy` on `<html>` (the root layout's `suppressHydrationWarning` covers it), while the network's answer is saved for next time in the background, so a page with no saved copy still streams. Only a 200 HTML page that wasn't redirected is saved.
- `scripts/build-service-worker.ts` builds `public/sw.js` (gitignored) before `next build`, stamped with `VERCEL_GIT_COMMIT_SHA` (listed in `turbo.json`, as is the file in the build's outputs). Each deploy's worker differs, so the browser installs it, and it deletes every other deploy's caches: a saved page never outlives the build files it needs. `proxy.ts` lets `/sw.js` through signed out, and `next.config.ts` serves it uncached.
- `SavedCopy` (`app/_components/saved-copy.tsx`, in the `(main)` and `(cook)` layouts) registers the worker in production only, asks it to look for a new deploy when the app comes back to the front, and calls `router.refresh()` on a page marked as saved (`refreshIfSaved`, `app/_lib/saved-copy.ts`): not offline, and once per page in 30 seconds, because a failed refresh loads the whole page, which the worker answers with the saved copy again.
- The switch: `SAVED_COPIES = false` in `rules.ts` makes the worker delete everything it saved and unregister itself, and the page stop registering it. One change and a deploy.
- `next dev` never registers it. Its behaviour is tested through `tests/service-worker/` (the rules, and the handlers against an in-memory cache); a real phone checks the rest (H5).

## Feature Rules

How each feature works, and what to keep true when changing it, is in [docs/features.md](docs/features.md). When a feature's behaviour or rules change, update its section there in the same change; only rules every change follows go here. Before changing a feature, read its section:

- [Recipes: ingredient lines, steps and scaling](docs/features.md#recipes-ingredient-lines-steps-and-scaling)
- [Library and tags](docs/features.md#library-and-tags)
- [The recipe form](docs/features.md#the-recipe-form)
- [Spaces, invites and defaults](docs/features.md#spaces-invites-and-defaults)
- [Plan](docs/features.md#plan)
- [Groceries](docs/features.md#groceries)
- [Live updates](docs/features.md#live-updates)
- [Import and the AI reader](docs/features.md#import-and-the-ai-reader)
- [Cook mode and servings](docs/features.md#cook-mode-and-servings)

## Backend Rules

- Every use case that lists or writes a space's contents calls `requireSpaceRole(spacesRepository, { spaceId, userId, type, minRole })` from `src/application/use-cases/spaces/require-space-role.ts`. Don't hand-roll membership checks.
- Writes check access and mutate inside one `startTransaction` so the check and the write see the same state.
- Every read inside a transaction passes `tx`: a read without it hangs on PGlite's one connection.
- `TransactionManagerService` rethrows domain errors (`NotFoundError`, `UnauthorizedError`, etc.) unchanged and only wraps unexpected driver errors. Keep it that way, or denials surface as "Transaction failed". A new domain error class that can be thrown inside a transaction must be added to `DOMAIN_ERRORS`.
- Transaction timeouts are Postgres-side (`set local statement_timeout` at the start of each transaction), so a timeout rolls back. Don't race the transaction against a JS timer: that reports failure while the work carries on and can still commit. Not `transaction_timeout` either: it kills the connection, which the Neon driver surfaces as an unhandled error.
- Loading several recipes or creating many goes through `getByIds` / `createMany` (a fixed handful of queries however many recipes), not a loop of `getById` / `create`. `getByIds` returns each found recipe once in no particular order, so map results back by id.
- Reading one recipe needs only a session (`getRecipe` returns `canEdit`, and `shareToken` for editors); listing or writing a book goes through `requireSpaceRole`. A view-only public link (`getSharedRecipe`, D99) needs neither: the token is the access, and it returns only `SharedRecipe`'s fields (no book, author or tags). The exception is All recipes (`getAllRecipes`), which lists only the user's own memberships (`listForUser`), so being in a book is its access check.
- Recording what someone did (docs/ux-plan.md D106): add the kind to `ACTIVITY_TYPES` with its details' schema and repeat window (null when every one counts), then call `recordActivity` (`src/application/use-cases/activity/record-activity.ts`) with `newActivity(...)` from the use case that does the thing, after its access checks and inside its transaction. No migration, and nothing calls the repository's `add` directly. A kind's details only gain optional fields, since rows are never rewritten; a change old rows wouldn't pass is a new kind. Something the app decides from (a limit, an Undo) gets a table of its own with strict columns, and may record an event too.
- Owner-only operations on any space type use `requireOwner` (`src/application/use-cases/spaces/require-owner.ts`). It, `requireItemEditor` (a grocery item) and `requireEntryEditor` (a meal) guard writes only, so they take the write's `tx` (required); `requireSpaceRole` takes it whenever there is one.
- Member names/emails come from Neon Auth's `neon_auth.user` via `src/infrastructure/repositories/neon-auth-users.ts`. Never move that table into `db/schema.ts`, or drizzle-kit will try to migrate Neon's managed schema. In a raw `sql` subquery that reads it, alias every table and qualify every column: Drizzle writes `${table.column}` unqualified in a one-table query, and `neon_auth.user` has an `id` and a `role` of its own (P26.3's `OWNER_NAME` failed on Neon for this). The test database's copy has Neon's columns, so such a query fails there too.
- Dates are plain "YYYY-MM-DD" strings end to end; never convert a plan date through `Date` in local time.
- "Today" comes from the server (`todayIn(PLAN_TIME_ZONE)`, in the controller or the page), never the phone.
- Validation errors come back per field: `toActionError` fills `ActionState.fields` (form field name → message) from the Zod issues, and actions' own checks throw `fieldError(field, message)` (see `app/actions/recipes.ts`) so they land under the right field too. `error` stays as a one-line summary.
- Server-action helpers (`actionLogger`, `text`, `toActionError`, `ActionState`) live in `app/actions/shared.ts`; the signed-in user comes from `getCurrentUserId` (`app/_lib/current-user.ts`) in pages and actions alike.
- One-time data work (a re-read, a cleanup) is done by Claude in a Claude Code session, never through the app's AI (docs/ux-plan.md D31). The app's AI is for its features, and the local `AI_GATEWAY_API_KEY` only for testing them. Export the records, answer them in session, and put the answers through the same checks and a dry-run/commit guard, as the P9.3 re-read did (`scripts/reread-recipes.ts`, removed once it had run).
- Naming (docs/ux-plan.md D28): a vendor's name appears only on the adapter that wraps it, meaning its class and file (`AblyRealtimeService`, `NeonAuthService`). Interfaces, DI symbols, use cases, controllers and pages stay neutral (`IRealtimeService`). Browser code has no DI container, so its one adapter module keeps a neutral file name and export (`app/_lib/live-updates.ts`, `listenToPlan`), and it's the only browser file that imports `ably`.
- An adapter whose vendor SDK only some requests use imports it on first use (`await import()` in the method, `type` imports at the top), as `AiGatewayRecipeReaderService` and `AblyRealtimeService` do: the DI container loads every adapter when a server function starts (docs/ux-plan.md P30.2, ../../docs/clean-architecture.md §3.4). `tests/di/container.test.ts` lists the packages kept out of start-up; a new one goes there too.
- Never import infrastructure directly in `app/`; always use DI symbols.
- `.env`'s `DATABASE_URL` is the production database (one database for local and deployed). Reading it is fine; `db:migrate`, the seed's `--commit` and any other write need Hector's explicit OK at that moment. Apply an additive migration before the deploy that uses it, and a drop after (next rule). A script that reads it through the app's own `db` or repositories runs outside Claude Code's sandbox: the Neon driver connects over a WebSocket, which the sandbox's network filter doesn't carry even with the host allowed ("Failed to connect", 2026-12-01). The Neon MCP's `run_sql` reads from inside it.
- Browser tests (docs/ux-plan.md P15.7) use a separate Neon project, `hectors-recipes-test`: no real data, its own Neon Auth and accounts, through the gitignored `.env.test` (`.worktreeinclude` copies it into new worktrees). A new migration goes there too, or the tests run against the old schema. From the app, outside Claude Code's sandbox: `bun --no-env-file --env-file=.env.test scripts/check-test-database.ts && bun --no-env-file --env-file=.env.test node_modules/.bin/drizzle-kit migrate`. `--no-env-file` keeps Bun from loading `.env` (production) as well, and the guard stops the run on any database but the test project's (used for 0020, 2026-10-31).
- Removing a column takes two deploys. Drizzle's inserts name every column in the schema (`default` for ones not given), so code whose schema still has a column breaks on insert once the column is gone. Take it out of `db/schema.ts` and deploy first; drop it in a migration applied after (0010 dropped `plan_entries.eaten` too early and it had to be put back; 0011 drops it after the deploy). Adding a nullable or defaulted column is safe before the deploy.

## UI Rules

- What each screen is for, which jobs cross it and what fits on it: [docs/ux-map.md](docs/ux-map.md). Place a change on it before designing it (the job, the screen and its room, the pattern, the cost to the other jobs; docs/ux-plan.md D70). A change that adds, moves or removes a screen, an action, a sheet or a way between screens updates the map in the same commit.
- Design system: "Hector's Recipes" in Claude Design (tokens, type, patterns, logo: https://claude.ai/artifact/LjXi5gzWvjsaw1w1vKcNQn; screen mockups drawn 2026-09-24, before most of today's screens, so the map is the record of what's built: https://claude.ai/artifact/DbiC7qhnhsWqXaQtyLF9Lw). In code it is `packages/ui/src/styles/themes/recipes.css` with `data-theme="recipes"` on `<html>`; fonts are Figtree (`--font-sans`) and Young Serif (`--font-heading`). Phase 35's refinements (docs/ux-plan.md D113–D120, Hector's picks of 2026-12-07 on a private page, https://claude.ai/artifact/YPczgpMwMXbGYNtUiBXELH) are in the Claude Design system too, matched to the code on 2026-12-07 (its tokens, brand book, components with a new quiet note card, and the thirteen produce drawings as assets): a field's edge (`--input`) at 3:1 or more on every surface, light and dark, with dividers (`--border`) left faint; and the drawings' own colours (`--produce-cream`, `-tan`, `-aubergine`, `-avocado`, `-pit`, mapped in `@repo/ui`'s globals.css), the same in light and dark like chart-1..5.
- Surfaces: library, plan and groceries use the base (Market); the recipe page sets `data-surface="reading"` on its `<article>`, and the `(cook)` layout sets `data-surface="cook"`.
- Type roles: a recipe's own words are `font-heading` (its name wherever it appears, the Ingredients and Method headings); everything else is the sans. Reading text is `text-lg`, a cook-mode step (one per screen) `text-2xl`, and step numbers are `marker:` utilities (serif, `primary`), as is cook mode's large step number (with its period: the serif's 1 alone reads as I).
- Text levels (D115): everything else is one of five. Title `text-2xl font-semibold` (a page's `<h1>`), Section `text-lg font-semibold` (a section's `<h2>`), Body `text-base` (help and descriptions, a sheet's own lines), Small `text-sm` (a row's second line, meta, inline errors and status, the tab bar), Label `text-xs font-semibold tracking-wide uppercase` (capitals only). No `text-xs` outside capitals.
- Bold moments: `ProduceTile` (`app/_components/produce-tile.tsx`) for a recipe without a photo or a YouTube video's thumbnail (`videoThumbnail`), or whose photo no longer loads (`RecipePhoto`, `app/_components/recipe-photo.tsx`): a tint of its drawing's colour, the drawing and the title's first letter, the drawing chosen by `produceFor` (`src/entities/produce.ts`: the first its title names, else one by chance; D118); `ProduceRow` (three drawings) on empty screens; the plan's lemon Today sticker; the tab bar's active pill; the welcome screen's produce row. The drawings are `ProduceArt` (`app/_components/produce-art.tsx`), thirteen in theme colours only, so they work in dark mode; a client component only for `useId`, which gives each drawing's clip its own id. At most one in view, except the library grid. The produce row also hops in a wave while the recipe reader works (`ReadingWait`, `app/_components/reading-wait.tsx`); that isn't a bold moment (docs/ux-plan.md D75), and it stands still with reduced motion.
- Motion between screens (docs/ux-plan.md D89): five moves, each through React's `<ViewTransition>`, with the keyframes in `app/globals.css`. Nothing else moves between screens. Each screen's moves are on the map (docs/ux-map.md).
  - **A card grows into its recipe.** The card's picture (its photo or produce tile) and the recipe page's share a name (`recipe-picture-<id>`), so it moves and resizes into place, and back into the card by the recipe's back link. It plays only when the recipe is ready at the tap (opened in the last 5 minutes, D87); otherwise the page fades up.
  - **Deeper and back.** A link into a page with a back link under the tab bar (Recipe, Books, Copy recipes, Members, Join) carries `transitionTypes={["go-deeper"]}`, and the page slides in from the right. The back link (`BackLink`) carries `go-back`, and the page slides out to the right. The browser's Back and the iPhone's back swipe carry no type and play no slide: Safari animates the swipe itself. Nor does the app's own swipe back (`SwipeBack`, D105) when it goes back: `router.back()` takes no transition type, and React gives a type only to the transition it was added in, which a Back's arrives after.
  - **Tabs crossfade.** The tab bar, the logo, Open meal plan and Open groceries carry `switch-tab`: a crossfade with no direction, the quickest of the moves.
  - **Cook mode rises** over the recipe (Cook carries `open-cook-mode`), and Done or Finish lowers it (`close-cook-mode`).
  - **A skeleton fades into its page** when the page arrives: a `loading.tsx` (inside `SkeletonMotion`) fades out over its page.
  - Any other link carries no type and moves nothing, and nor do the full-screen tasks' Cancel and Save.
  - `PageMotion` (`app/_components/page-motion.tsx`) turns a type into a move. It goes in each `page.tsx` that moves, around everything the page shows, because `(main)`'s layout never enters or leaves. Cook mode's layout is the exception: it comes and goes with its one page, so its `PageMotion` is there, around a `<main>` with a background, so it rises as a solid sheet. `RecipePicture` names the card's and the recipe's picture; in a grouped library only a recipe's first card has it, as two can't share a name. Every one has `default="none"`, so a refresh, a save or live updates move nothing.
  - The header and the tab bar have view-transition names of their own (`data-motion-name`) and never move.
  - `<html>` takes no part (`:root { view-transition-name: none }`), so only those parts move, and with `::view-transition { pointer-events: none }` a tap reaches anything that isn't moving: a page under its fading skeleton, for one. What is moving ignores taps until its move ends (checked in headless Chromium, 2026-10-08): the page sliding in, cook mode rising, the header and the tab bar. So does the page while React holds a reveal for on-screen images, up to 500 ms.
  - Each move takes under 400 ms. With reduced motion nothing moves: each screen replaces the last. The browser flows run with reduced motion, since a flow taps faster than a person; check the moves by hand.
  - The week's slide-in (D54) and cook mode's screens (D63) keep their own motion; a change of week carries no type. Motion isn't a bold moment (D75).
- While a page is on screen but can't be tapped yet, the produce row hops under the header (docs/ux-plan.md D104): `PageWait` in the root layout, moving by CSS alone (`[data-page-wait]` in `app/globals.css`, transform and opacity only, since it plays while the page's code loads), shown after 300 ms and hidden once the page's `ReadyMark` sets `data-ready` on `<html>`. Every page renders `<ReadyMark />` inside its own content, error and not-found included, and `tests/app/pages-ready.test.ts` fails on one that doesn't. It has to be the page's own: React takes over the root layout before the page's sections, and a tap on a section it hasn't reached, whose code hasn't loaded, is dropped (react-dom's `dispatchEvent` tries to take it over at once, and stops the tap when it can't). The root layout's `<ReadyMark of="shell" />` only records `shell-ready`, for timing the gap. Both ignore taps and screen readers.
- Every page with a `BackLink` goes back on a swipe right (D105, `SwipeBack`, with the week's and cook mode's rule, `swipeDirection`); a new page with a back link gets it with no more work. Don't put a back link on a page whose sideways swipe means something else.
- The design lint's rules are errors here: fix with tokens, variants (`quiet` for muted actions), `InputGroup`, `Drawer` (bottom sheets), `no-scrollbar` and the safe-area utilities (`pb-safe-20` under the tab bar).
- Logo and icons: `app/_components/logo.tsx` (generated from the system's logo; theme colours), `app/icon.svg` (favicon), `app/_lib/app-icon.tsx` (the PNG icons, drawn with `<img>` of the SVG so no inline styles are needed).
- Mobile-first at 375px. Pages live under `app/(main)/` to get the header and bottom tab bar, except full-screen tasks: cook mode `(cook)` and the recipe form `(form)`, which carry their own way out (Done, Cancel). Every other page that isn't a tab opens with `BackLink` (`app/_components/back-link.tsx`), labelled with where it goes ("Recipes", the book's name), not "Back to …".
- Link-styled buttons: `<Button nativeButton={false} render={<Link href=… />}>` (Base UI, not Radix `asChild`). `Badge` takes `render` the same way (`<Badge variant="secondary" render={<Link href=… />}>`, which passes the design lint); the recipe page's tag chips use `badgeVariants()` on a `Link`, which also passes.
- Screen words follow the map's Words section (docs/ux-map.md, D84): the grocery list is Groceries and the plan is Meal plan on every button, sheet, tab and message. Code names (`plan`, `AddToListButton`) don't change.
- Anything you tap to act or go somewhere looks like a button (docs/ux-plan.md D32, kinds by D114), at `lg` (45 px): filled (`default`) for the screen's one main action; `secondary` for a real second action; `bordered` (a white chip with an `input` edge) for a choice not picked (the day pickers, Appearance; the recipe form's tag chips match it by hand) and for a button that changes a number or a week (the servings stepper, the week arrows, Today on Meal plan), with a picked choice filled; `ghost` for an icon button that opens something (⋯, the account button) and `quiet` for Cancel. An empty screen's own button stays `secondary` when the page already has a filled one. Icon-only buttons are `icon-lg`. No `outline` buttons. No text links or underline-on-hover buttons. What stays a link: the back link, a link out to a recipe's source, a planned meal's title, tag chips, and rows or cards that are the thing itself (a recipe card, a book on Books).
- Forms that can fail validation submit via `onSubmit` + `startTransition(() => formAction(formData))`; a plain `<form action>` makes React 19 reset uncontrolled fields and wipe the user's input.
- Single-button server actions (revoke, remove, role change) use `app/_components/action-form.tsx` for pending state and inline errors.
- Lists you check off: the whole row is a `<label>` around a visually hidden checkbox (the design system's pattern; `CheckRow`, `app/_components/check-row.tsx`, used by Groceries and cook mode's ingredients), so any action on the row sits outside the label, behind a ⋯ button that opens a bottom sheet (`GroceryItemSheet`: Edit, Remove from groceries; `PlanEntrySheet`: Change days, Add to groceries (or Add to groceries again), Not eating it on Mon 5 (from a leftovers day), Remove meal). Sheet buttons are `lg` (45 px); the sheet shows actions first, so the keyboard only opens on Edit.
- An action that takes something away asks first in a dialog: Delete (`DeleteSpaceButton`, `DeleteRecipeButton`), and Remove, Leave and Turn off on Members (`ConfirmActionButton`: Cancel, or the action again as `destructive`).
- Server actions called from a tap (mark cooked, clear, …) go through `callAction` (`app/_lib/call-action.ts`) and show its message inline; one that returns what it did (`AddToListState`) goes through `callResultAction`, which gives back its state or a failed one. A dropped connection throws rather than returning `{ error }`, and without this it lands on the error page, which is exactly what happens in a store with no signal.
- Tab pages open with `PageTitle` (`space-header.tsx`): a small label (with the role badge when it isn't yours), the title (two lines before it clips), and beside it the main action (`action`, the library's Add recipe; on Meal plan, which has none, Show, which days the week shows, D93) and a ⋯ (`menu`, docs/ux-plan.md D42). The ⋯ is `TitleMenu` (`title-menu.tsx`), a bottom sheet of actions; there's no row of buttons under the title. Space pages use `SpaceHeader`, whose ⋯ is `SpaceMenu`: Invite (owners), Members, then the page's own actions (its `children`: the plan's Make my default meal plan / Start my own meal plan, the library's All books); `label` overrides the type label, as on Groceries: "Groceries" over the plan's name; pickers use `SpacePicker` / `@repo/ui`'s `NativeSelect` with `NativeSelectOption` (a plain `<select>`, so phones show their own picker, with the design system's chevron rather than the browser's). A new one is `size="lg"` (45 px, as Meal plan's Show); the library's Sort and group and Groceries' Group by are still the default 40 px. Its `className` lands on the wrapper, which is `w-fit`: pass `w-full` to fill a column.
- Dates rendered in client components use a fixed locale and `PLAN_TIME_ZONE`, or the server's UTC render won't match the phone's.
- Entities are pure and safe to import in client components (the form's parse preview and the servings stepper reuse the server's parser and scaler).

## Testing

- `tests/` mirrors the source tree: the test for `src/entities/scaling.ts` is `tests/src/entities/scaling.test.ts`, for `app/_lib/safe-redirect.ts` it's `tests/app/_lib/safe-redirect.test.ts`. New source file with logic → matching test file.
- Shared setup lives in `tests/_support/` (it mirrors nothing): `makeApp()` wires every use case to one set of repositories (in-memory mocks by default) with fixtures (`newSpace`, `newRecipe`, `join`), plus `OWNER` / `PARTNER` / `STRANGER` user ids. `groceryFixture()` adds a plan (whose grocery list the tests fill) and two recipes that share ingredients.
- Tests add members through `repos.spaces.addMember` (via `app.join`), never a mock-only shortcut, so the same test can run against the real repositories.
- `tests/_support/preload.ts` runs before every test (`bunfig.toml`). It deletes `DATABASE_URL`, the auth env vars, `ABLY_API_KEY`, `AI_GATEWAY_API_KEY` and `VERCEL_OIDC_TOKEN` that Bun loads from `.env`, so no test can reach the live database, auth, Ably or the AI Gateway, and it stubs `next/cache`, `next/navigation` and `getCurrentUserId`. Its `useRouter` returns one object, as Next's does: a new one each call re-runs every effect that depends on it, and the page never settles. Action and page-helper tests read `nextState` (who's signed in, what was revalidated) and catch `Redirected` / `NotFoundPage` from `tests/_support/next.ts`.
- Actions and page helpers run through the real DI container, whose mock repositories live for the whole test run: call `signInAsNewUser()` in `beforeEach` so each test starts with empty data.
- Database: `@/db` is swapped for PGlite (an in-memory Postgres, `tests/_support/database.ts`) in the preload, with the real migrations applied. Nothing in tests can reach Neon.
- PGlite's clock ticks in whole milliseconds (Neon's in microseconds), so rows stamped by `now()` in back-to-back transactions can share a time, and an order by `created_at` alone comes back either way on `[postgres]` now and then. A list kept in the order its rows were added steps each stamp past the newest row's, as grocery items (`nextCreatedAt`) and bookmarks do.
- Use-case tests use `describeEachBackend(...)` instead of `describe(...)`: each runs twice, on the mock repositories and on the real ones over PGlite (`[mock]` / `[postgres]` in the output). A test that fails only on `[postgres]` means a mock has drifted from the real SQL; fix the mock.
- Things only a database can show (constraints, cascades, advisory lock, member names from `neon_auth.user`, transaction rollback) are in `tests/src/infrastructure/**`, Postgres only. Call `resetDatabase()` in `beforeEach`; `sql()` runs raw queries for assertions. `resetDatabase` empties the tables it names, and in `tags` keeps only the migrations' rows (`STARTING_TAGS`), deleting any a test added. Don't run `sql()` inside an open transaction: PGlite has one connection, so it waits forever.
- Adding a migration needs nothing extra: the test database applies `db/migrations/` itself. A migration that moves data gets its own test from the schema before it (`tests/db/migrations/`): apply the earlier migrations' SQL to a PGlite once in `beforeAll`, `clone()` it in `beforeEach`, seed, then run it in a transaction as the migrator does. Replaying the migrations per test ran past bun's 5 s limit on CI, and the timed-out setup then ran into the next test's database.
- Controllers: `controllerBasics()` (`tests/_support/controller.ts`) covers the three things every controller does (signed-out rejected, bad input rejected before the use case, parsed input passed on). Give it a valid input, the expected use-case arguments, and labelled bad inputs.
- The goal is a safety net for the basics, not exhaustive specs: cover the rule and its main denial (e.g. viewer can't), skip restating the implementation.
- Screen tests (docs/ux-plan.md D49, Phase 15) are `*.test.tsx`, beside the other tests in the mirrored tree (`tests/app/_components/plan-entry-sheet.test.tsx`). They render real components with React Testing Library and user-event in happy-dom, against the real server actions and the test container's repositories (`signInAsNewUser()`, then make data through controllers or actions, as the action tests do; `planScreenFixture()` in `tests/_support/plan-screens.ts` does it for the plan's screens). Don't `mock.module` an action or component there: Bun keeps a module mock for the whole run, so it would change other files' tests.
- Screen tests run in a pass of their own, each file isolated, with `tests/_support/dom.ts` preloaded (the browser, and a clean page after each test): happy-dom replaces fetch, Request, Headers and the timers, and its Headers hide cookies, which the rest of the suite needs as Bun has them. `bunfig.toml` leaves `*.test.tsx` out of a plain `bun test`; `bun run test:screens` runs them (`bun run test:screens tests/app/_components/x.test.tsx` for one file; add `--rerun-each 10` to check a new one isn't flaky); `bun run test` runs both, as CI does.
- In a screen test, find things as a person would: by role and name (`getByRole("button", { name: "Change days" })`), within a labelled group when a name repeats (`within(getByRole("group", { name: "Eat on" }))`). Use the queries `render` returns rather than `screen`. Bottom sheets (Base UI's Drawer) work in happy-dom. A link-styled `Button` (`nativeButton={false}`) has the button role: check its `href` through `closest("a")`.
- Check where the cursor is with `focused()` (`tests/_support/focus.ts`: the focused element's label or text, or "the page"), never `expect(document.activeElement).toBe(element)`: over a large page that assertion passed when it shouldn't have (P15.4). Compare strings, not elements, in screen tests.
- A whole page can be rendered as the server would: `render(await GroceriesPage({ searchParams: Promise.resolve({ plan }) }))`, and `rerender` with a fresh `await GroceriesPage(…)` stands in for the refresh after an action (`revalidatePath` is a stub). Keep the document hidden (`Object.defineProperty(document, "visibilityState", …)`) so live updates don't connect, and stub `window.matchMedia` for reduced motion where a component animates (happy-dom runs Web Animations, and a cancelled one rejects its `finished` promise, so mark it handled as `ReadingWait` does). `navigator.onLine` can be set the same way to test what happens with no signal (`tests/app/(main)/groceries/page.test.tsx`).
- Return's default (a form's implicit submit) isn't run by happy-dom; check that a handler stopped it with `fireEvent.keyDown(field, { key: "Enter" })`, which returns `false` when it did.
- A tap that calls an action finishes after `user.click` returns: wait for what it changes (`findByText`, `findByRole`, or `waitFor` around a read of the repositories), never `getBy` straight after, which races and fails now and then. Anything that uses the server's "today" (an action's range) is planned from `todayIn(PLAN_TIME_ZONE)` in the test, not a fixed date.
- Browser flows (docs/ux-plan.md P15.7) are `tests/flows/*.flow.ts`: Playwright on a phone-sized Chromium against a dev server on the test project, run with `bun run test:flows`, locally only (not part of `bun run test` or CI). `playwright.config.ts` reads `.env.test` and passes it to the dev server; Next uses an env file's value only when the key isn't already set, so it wins over `.env`. The server runs on port 3300, never one of `.claude/launch.json`'s (they use production's `.env`), and is never reused. Before it starts, `scripts/check-test-database.ts` stops the run unless the database carries the test project's comment (`COMMENT ON DATABASE neondb IS 'hectors-recipes-test'`) and auth is on the same Neon endpoint. Each run signs up a new account. A checklist row is tapped by its words (its checkbox is hidden under the drawn box), and Got it starts closed. Playwright's touchscreen only taps: a swipe is sent as touch events through Chromium's DevTools protocol (`swipe` in `tests/flows/touch.ts`, given the element to swipe across).
  - Next.js keeps the last pages you left in the DOM, hidden (Cache Components, docs/ux-plan.md D88). `getByRole` skips them, but `getByText` finds their text too, so a tap or a swipe by text whose words also appear on an earlier page (a recipe's ingredients on Groceries or in cook mode) adds `.filter({ visible: true })`.
  - A flow that checks a page after a write reloads inside its poll: in `next dev`, a page whose loader is `'use cache: private'` (the library, Books, a recipe) answers a reload with its previous result once ([lesson](../../docs/solutions/test-failures/next-dev-answers-a-reload-from-the-private-cache-it-kept.md)).
  - Flows sign up with `signUp` (`tests/flows/sign-up.ts`). Files are chosen through the picker (`page.waitForEvent("filechooser")`), from `tests/_support/files/`. Find a message by its text, not `getByRole("alert")`: Next's route announcer is an alert on every page.
  - A read with the real AI costs a few cents. So the AI key is left out of the dev server and flows tagged `@ai` are skipped, unless asked for: `FLOWS_AI=1 bun run test:flows`.
  - Next allows one `next dev` per folder, so a preview server from `.claude/launch.json` running in the same checkout stops the flows' server ("Another next dev server is already running"). Stop it first.
  - From a Claude Code session, run the flows outside its sandbox (checked 2026-10-31). Inside it, Turbopack's dev server can't start ("unable to start FSEvent stream"), and the sandbox's network filter answers the test database with a 403, "Connection blocked by network allowlist", which reads like Neon's IP allowlist but isn't.
- Browser-tool testing note: the automation's Enter key doesn't trigger implicit form submission (verified on a plain HTML form), so click submit buttons in automated checks.
- Browser-tool testing note: at the mobile preset the pane scales the emulated screen, and taps land about 4% off, worse lower on the screen (a tap sent at y 640 arrived at 667), so a bottom sheet's buttons can be missed. Drive them with `element.click()` in `javascript_tool`, confirm where a tap arrived with a `pointerdown` listener, and leave finger taps to the real-phone check.

## Auth Rules

- Route all auth access through `IAuthenticationService` in app/actions/pages.
- `lib/auth/server.ts` is only for the auth route (`app/(api)/api/auth/[...path]/route.ts`), the auth pages (`app/(auth)/auth/[path]/page.tsx`) and the auth service implementation (`src/infrastructure/services/neon-auth.service.ts`).
- Pages can't write cookies, and Neon's `getSession()` writes one when its cached copy of the session has expired and Neon hands back a refreshed cookie; in a page that throws and the page fails as signed out. `proxy.ts` therefore refreshes the copy (through our own `/api/auth/get-session` route) whenever its cookie is missing, passing the new cookies to the browser and to that request's render; an ended session goes to `/welcome` (with `redirectTo`). See [../../docs/proxy-auth-research.md](../../docs/proxy-auth-research.md) (2026-09 and 2026-11 addenda).
- The copy lasts a day (`sessionDataTtl` in `lib/auth/server.ts`, docs/ux-plan.md D101), not the SDK's 5 minutes, because the refresh runs before the page's first byte and often waits on the database waking up. Don't shorten it below the usual gap between opens. A session ended from elsewhere keeps working on a device for up to a day; signing out on the device clears its copy at once.
- `/auth/*` pages send someone already signed in back into the app, except `sign-out` (`skipsWhenSignedIn` in `app/_lib/auth-paths.ts`): sign-out needs the session it ends.
- `/welcome` is where signed-out visitors start. The proxy handles it by cookie alone: signed in goes on to `redirectTo` (through `safeRedirect`), signed out sees it. It isn't in the matcher's skip list, so keep that check in the proxy.
- Sign-in keeps the return path: `proxy.ts` sends signed-out visitors to `/welcome?redirectTo=<path>`, the welcome screen passes it on to the sign-up and sign-in links, and `app/(auth)/auth/[path]/page.tsx` only honors same-app paths (`app/_lib/safe-redirect.ts`, which resolves the path the way a browser would, so `/\evil.com` is caught) and passes them to `AuthView` as a prop (the prop overrides the raw query param, which AuthView would otherwise trust).
- Two controllers work signed out; keep each to what it returns now. The invite preview (`IPreviewInviteController`): the welcome screen names the space an invite is for, with only the space's name and type and the link's role. A recipe's view-only link (`IGetSharedRecipeController`, docs/ux-plan.md D99): only `SharedRecipe`'s fields, for a token of 24 base64url characters.
- `proxy.ts` sends every signed-out request to `/welcome` except `/shared/<token>` (`SHARED_RECIPE`, one path segment, nothing under it). A new signed-out page needs its own line there and a proxy test.
- Safari (including the iOS Simulator) can't sign in on `http://localhost`: Neon Auth always marks its cookies `Secure`, and WebKit drops Secure cookies over plain http (Chrome treats localhost as secure, so the browser pane works). Check iPhone Safari against the deployed HTTPS site instead (`https://recipes.hectorfgonzalez.com`, one database for both).
- Neon's auth screens are styled through `AuthView`'s `classNames` (the card frame is removed) and `localization` (the app's wording), set in `app/(auth)/auth/[path]/page.tsx`.
- Neon's sign-in kit (the components from `@neondatabase/auth/react` and the browser's auth client, `@neondatabase/auth/next`) is 870 KB of JavaScript, so it loads only on the pages that draw its views: `AuthProvider` sits in `app/(auth)/auth/layout.tsx` and `app/(main)/account/layout.tsx`, not the root (docs/ux-plan.md D102). The header's account button is a plain link to Account, where Sign out is a button. `tests/app/layout.test.ts` fails if the root or signed-in layout reaches the kit again; its path constants (`@neondatabase/auth/react/ui/server`) are plain strings and fine anywhere.

## Logging Rules

- Never call `console.*` directly.
- Use `ILoggerService` in server-side app/layers.
- Use `lib/logger.ts` in root/edge files.

## Deploying (Vercel)

- Vercel project root directory: `apps/hectors-recipes` (Next.js preset; Bun is detected from the root `bun.lock`).
- Env vars: `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `ABLY_API_KEY` (same as `.env`; `LOG_LEVEL` optional). `ABLY_API_KEY` is server-only, limited to `publish` and `subscribe` on `plan:*`; without it the app works and live updates are off.
- AI Gateway: production authenticates with Vercel OIDC, so don't add `AI_GATEWAY_API_KEY` in Vercel (D27); it lives in the local `.env` only. There's no Gateway budget: the account's credit is the limit (about $18 on 2026-10-08, docs/ux-plan.md D86), and a read refused for spent credit (a 402, `budget-paused`) asks people to let Hector know. The Gateway's free tier refuses Claude models (403 "Free tier users do not have access to this model"), so reading recipes needs paid Gateway credits (bought 2026-09-26). The adapter's log line has input, output and reasoning tokens (an `info` line, so shown in production only with `LOG_LEVEL=info` or `debug`); a recipe read costs a few cents with Opus 5.5 ($4 in, $20 out per million tokens on the Gateway): a short typed recipe was 2,471 in and 948 out, about 3¢, in 12 s. Nothing reads the Gateway at build time, so it isn't in `turbo.json`.
- Turborepo runs builds in strict env mode: a variable not listed in this app's `turbo.json` (`tasks.build.env`) is withheld from `next build` even if it's set in Vercel. Add new env vars there too.
- Every domain the app runs on must be added in the Neon console: Auth → Configuration → Domains (`https://…`, no trailing slash). Previews need a wildcard entry.

## Commands

```bash
bun run dev --filter=hectors-recipes
bun run build --filter=hectors-recipes
bun run --filter=hectors-recipes db:generate   # after editing db/schema.ts
bun run --filter=hectors-recipes db:migrate    # apply pending migrations
bun run --filter=hectors-recipes db:studio
bun run test --filter=hectors-recipes          # both passes; or from apps/hectors-recipes: bun run test
bun run --filter=hectors-recipes test:screens  # the screen tests (*.test.tsx) alone
bun run --filter=hectors-recipes test:flows    # the browser flows, on the test project (needs .env.test)

# Obsidian seed (from apps/hectors-recipes; reads the vault, never writes to it)
OBSIDIAN_RECIPES_DIR="<recipes folder>" bun scripts/seed-from-obsidian.ts
OBSIDIAN_RECIPES_DIR="…" bun scripts/seed-from-obsidian.ts --commit --email=<account email>
```

`tsconfig.json` sets `"types": ["bun"]`. TypeScript 6+ no longer auto-includes `@types/*`, so without it `tsc` and `next build` fail on `bun:test` imports in `tests/`.

## Before Finishing Any Change

```bash
bun check --filter=hectors-recipes
bun ts --filter=hectors-recipes
bun run test --filter=hectors-recipes
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
