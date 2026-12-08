# Hector's Recipes: code map

Where each folder and file lives and what it holds, kept current as features add files. Section names in parentheses, such as Testing, are the app's [AGENTS.md](../AGENTS.md)'s or [testing.md](testing.md)'s.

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
