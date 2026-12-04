# FOOD AI Studio -> FOOD migration status

Last checked: 2026-12-04

## Repositories
- Source: `baxtiyornajimov871-byte/food-ai-studio`
- Target: `baxtiyornajimov871-byte/FOOD`
- Work branch: `feat/food-ai-studio-integration`
- The source repository is not modified.
- The target `main` branch is not modified by this migration branch.

## Ported into the target branch
- React 19 + TypeScript + Vite application entry and build setup.
- Express backend source and API client/service layer.
- Authentication context and shared FOOD domain types.
- Super Admin, owner, restaurant admin, staff workspace, public menu, display and complaint pages.
- Cashier POS, waiter, kitchen/KDS and razdasha workspaces.
- Inventory, complaint management, SLA analytics and admin terminal components.
- FOOD visual system styles, shared image component, SLA badge and category/hero images.
- Dependency conflict fix: Vite 8 requires a newer esbuild peer range; target package now uses esbuild ^0.28.0.
- Original FOOD HTML interface preserved as `legacy/food-original.html`; original `src/index.html` also remains in place.

## Source files intentionally not copied
- `bun.lock`: source uses npm scripts in target; lockfile is Bun-specific and should not be mixed with npm dependency resolution.
- `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`: these describe a Firebase setup not currently wired as the authoritative data path in the copied Express application. Must be reviewed before any Firebase adoption.
- `public/assets/aistudio/*`: archived AI Studio notes/prototype assets, not imported by the active React app. Copy only if a concrete active UI dependency is found.
- `metadata.json`: source-generation metadata, not required at runtime.

## Verified
- Vercel successfully built the static Vite frontend on the migration branch (READY deployment).
- The source's latest changes to `SlaAnalyticsSection.tsx` and `RestaurantAdminPage.tsx` are already present in the target branch.
- The target's original FOOD HTML file was preserved in `legacy/food-original.html`.

## Not yet complete / requires work
1. Backend runtime: `server.ts` currently starts Express with `app.listen()`; a successful Vite build does not prove that `/api/*` routes run on Vercel.
2. Persistence: the copied backend writes to local JSON files; production needs durable shared database storage and safe concurrent writes.
3. Authentication/security: remove the fallback Super Admin password, review staff authorization and all route guards, add rate limiting/security headers, and validate server-side order inputs.
4. Operational integrity: verify inventory deduction/reversal, cancellation/refund, payment invariants, idempotency and multi-user concurrency.
5. Existing FOOD feature parity: map all 80 legacy HTML functions and six legacy API actions to the new app; identify and implement any missing workflows before replacing the old experience.
6. Functional tests: login, restaurant creation, QR/table order, online order, cashier, waiter, kitchen, bar, razdasha, inventory, complaints, display, reports and Super Admin flows.
7. Deployment: configure the backend and durable database, then run end-to-end tests on a preview deployment before merging to `main`.

## Important
A READY Vercel deployment currently proves only that the frontend bundle built. It is not evidence that backend APIs, database persistence, authentication or business workflows are production-ready.


## Super Admin panel sync (2026-12-04)
- `src/pages/SuperAdminPage.tsx` synchronized with the current `food-ai-studio/main` implementation.
- Added the source `BackButton` component and navigation history helper required by the panel.
- Existing target API/service methods are retained; this UI sync does not migrate legacy FOOD accounts or production data.
- Preview deployment must be checked for build status; API runtime and persistence remain separate unfinished work.
