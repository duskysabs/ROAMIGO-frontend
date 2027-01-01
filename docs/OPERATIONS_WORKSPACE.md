# Operations workspace

Administration, Booking and Accounting share `components/operations/OperationsShell.tsx`, including the sidebar, identity, mobile drawer and sign-out. Sidebar groups reflect operational responsibilities, not separate backend roles. Navigation is declared in `lib/operations/navigation.ts`.

- Verified STAFF and ADMIN accounts can use both groups. Only ADMIN sees the Administration category and its management pages.
- Existing `/staff` and `/accounting` URLs, bookmarks, login destinations and server checks remain valid.
- Booking and Accounting retain their own overview pages. Live record views and consolidation are documented in OPERATIONS_RECORDS.md.
- Customer and Driver accounts remain outside these workspaces. Sidebar visibility does not grant access; server layouts, pages and API routes still enforce authorization.
- The sidebar scrolls independently so all groups remain reachable on short screens. The existing mobile focus trap, Escape handling, backdrop and close controls are reused.

Booking and Accounting are responsibilities shared by Staff and Admin, not separate backend roles. See OPERATIONS_RECORDS.md for the current payment record views and their verification status.

## Earlier verification

Before Administration joined the shared shell, user-run verification passed on December 3, 2026: 8 focused navigation and Staff-access tests, lint, and the production build including TypeScript. Browser verification has not been run for this change. Before release, check Staff and Admin, booking detail deep links, Accounting routes, sidebar scrolling and the mobile drawer at 390px.

## Shared notifications

Notifications has one sidebar entry at `/staff/notifications`, outside the Booking and Accounting groups. Both header shortcuts target this inbox. The previous `/accounting/notifications` URL redirects to it. Category and read-status filters are sent to the backend before pagination. Marking the entire inbox read applies across all categories, including records outside the current filters.

## Entry URLs

Use `/operations` to enter the Booking and Accounting workspace, or `/admin` to enter Administration. Signed-out visitors are sent to the shared login form with the appropriate destination. `/operations` uses the existing Staff authorization check and opens `/staff` after login. Administration remains restricted to Admin accounts.


## Administration in the shared workspace

Administration uses OperationsShell alongside Booking and Accounting. Admin sees the three collapsible categories in that order, with Overview, Payment Policy, Booking Notice Policy, Staff, Vehicles, Vehicle Categories, Drivers, Tour Packages, Pricing and Integrations inside Administration. Staff sees Booking and Accounting only. Notifications, profile, help and sign-out remain shared.

Administration uses OperationsShell alongside Booking and Accounting. Admin sees the three collapsible categories in that order, with Overview, Payment Policy, Booking Notice Policy, Staff, Vehicles, Vehicle Categories, Drivers, Tour Packages and Pricing inside Administration. Staff sees Booking and Accounting only. Notifications, profile, help and sign-out remain shared.

Vehicle Categories manages category creation and activation using existing Admin endpoints. Vehicles and Pricing include inactive categories for preparation before customer visibility is enabled. See VEHICLE_CATEGORIES.md for the setup sequence and verification status.

The existing Admin layout still calls requireAdmin on the server, and Admin APIs retain their authorization checks. Sidebar visibility does not grant access. Existing /admin, /staff and /accounting URLs are retained. Admin content keeps its admin-content skip target and feature styles inside the shared shell.

Reuses OperationsShell, StaffIcon, useMobileNavigation and LogoutButton. The separate AdminNavigation component is removed. Navigation regression cases cover role-specific group ordering, Admin links and active-route matching. Checks for this change have not been run.

## Administration overview

`/admin` displays live summary cards, actionable attention items and grouped management links for People, Fleet & catalog and Booking rules. It reuses PageHeading, Card, Alert, Button and StaffIcon inside the existing Admin-only layout. AdminOverview is feature composition; no shared component API changed.

The server loads existing authenticated APIs without caching and passes only aggregate counts to the overview. Active staff requires active employment and accounts. Available vehicles means recorded AVAILABLE status, not guaranteed booking eligibility. Active drivers have active Staff accounts and are not INACTIVE; licence warnings are shown separately. Published packages means ACTIVE package records.

Attention checks flag expired licences, licences due today or within 30 days in Philippine time, non-inactive vehicles without designated drivers, and active categories without currently effective active pricing. All paginated fleet pages are collected before counting, with a 2,000-record bound per fleet resource. A failed, invalid, changing or oversized source is unavailable, not zero. Partial failures preserve other counts, identify incomplete checks and offer Retry overview. No all-clear message appears when any source is unavailable. Authorization failures retain the existing login or denied-access behavior.

Desktop browser verification confirmed the loading state, live counts, vehicle-pairing warning and grouped navigation links rendered. Mobile, empty-state and failure-state browser checks: not run. Regression cases for zero/unavailable counts, licence boundaries, pairings, effective pricing and malformed data are in `tests/admin-overview.test.mjs`. Tests, lint, type checks and production build: not run. Verification commands are deferred until requested.

## Loading feedback

Admin, Booking and Accounting route loading boundaries reuse WorkspaceLoading, which selects a page-shaped WorkspaceSkeleton. In-page data loads also use shared skeleton layouts for records, calendars, reports, booking details/reviews, policies, pricing, profiles and queues. Metrics render neutral shapes while loading, without invented totals. Shared skeletons respect reduced motion and preserve existing error recovery and authorization. The customer loaders use the same Skeleton primitive. Skeletons are shown for initial loads and requests that clear their previous records; existing mutation progress labels remain unchanged. Component examples and verification status are recorded in FRONTEND_DESIGN.md.

## Admin staff directory

`/admin/staff` uses the feature-level StaffDirectory instead of the generic card listing. The desktop table shows name, linked-driver indication, role, phone, employment status and account status, with a single View Details action. Mobile reuses the labelled responsive-table pattern. Record IDs and authentication references are inside a collapsed Technical References disclosure in the side drawer.

Search and Employment Status, Account Status and Driver Link filters are validated by the Admin proxy and forwarded to the existing backend before pagination. Search uses the backend's first-name, last-name and phone matching. All filter changes reset to page one. Unknown, duplicate or invalid query fields are rejected, and the existing server-side Admin check still applies to list, detail and mutation requests. Staff records are validated before rendering; loading, empty, error, missing-record and permission responses remain explicit.

The detail drawer fetches its current staff record on opening. Edit Profile and Change Employment Status reuse AdminEditor and the existing action contracts, including employment-change confirmation. Closing an editor reloads the list; returning from a detail action reopens the record with a fresh read. There is no persistent Refresh Records control. Failed reads offer Retry. Active status uses the existing green badge, Suspended uses warning and Inactive remains neutral.

Desktop browser checks completed with a fresh Administrator session: 24-record directory, search across backend records, combined driver-link filtering, fresh detail drawer, profile editor and cancellation back to details. Mobile layout at 390px had no internal table overflow. No staff records were created or modified during browser verification. The older browser session initially failed the existing Admin access check; backend health and fresh-session authentication returned HTTP 200. Automated tests, lint, type checks and build: not run. Regression cases for query validation, authorization and staff parsing are saved for later verification.

Staff directory visual polish: filters use a balanced responsive grid with equal control heights. Table row headers and data cells share padding, borders, alignment, and hover/focus shading. Details actions reuse the quiet Button and StaffIcon arrow, while missing phone values use muted text. Pagination buttons size to their labels. Browser review confirmed the populated desktop table, details drawer, and mobile cards without horizontal overflow. Automated checks were not run.


## Admin Vehicles and Drivers directories

FleetDirectory handles `/admin/vehicles` and `/admin/drivers`. Authenticated Admin API reads validate allowed query keys, reject duplicates, limit search to 100 characters, validate readiness enums and vehicle category UUIDs, and forward search/filter values to the existing backend endpoints before pagination (20 records per page). Details are fetched afresh by UUID. Existing AdminEditor actions, backend authorization and write confirmations are preserved. Lists reload after an editor closes; successful vehicle removal returns to the list. Vehicle category failures block category-dependent saves and expose Retry. Empty, error and out-of-range pagination states are handled explicitly.

Browser review confirmed both populated directories, vehicle readiness/category/search filters, driver licence search, the driver no-match state, both details drawers and both existing edit forms with Cancel. No record writes were performed. Mobile review confirmed labelled cards and no document or table horizontal overflow at a 390px viewport request. Staff was reviewed again after its styles became shared. Regression cases for fleet query validation, Admin authorization, detail routing and loading variants were updated. Tests, lint, formatter, type checking and build: not run. Verification commands remain deferred until requested.


## Private Admin record photos

The Node route `/api/admin/photos/[resource]/[id]` supports authenticated Admin GET, PUT and DELETE for Staff, Vehicles and Drivers. Every request verifies the session, role, UUID and existing backend record. Writes verify the request origin. Driver photos resolve to the backend-verified Staff ID; there is one portrait per staff member. Vehicle photos have separate storage. Responses use private, no-store caching and nosniff headers.

Uploads are limited to 5 MB, validated by file signatures and decoded image format, reject animation and limit decoding to 16 million pixels. Sharp normalizes orientation, removes source metadata, resizes portraits to fit 512 by 512 and vehicles to fit 1600 by 1200, and uploads WebP. Original filenames and source files are not retained. No runtime photos are written to the frontend filesystem.

### Supabase Storage

Photos live in the private `record-photos` bucket. Paths are `staff/<staff UUID>.webp` and `vehicles/<vehicle UUID>.webp`. `lib/admin/photo-storage.ts` calls the Storage API with the verified user's access token and a server-only publishable key. No service-role key or public/signed photo URL is sent to the browser. The application proxies authenticated downloads through the existing photo route. Missing objects return 404; storage/configuration failures return 503. Replacement uses Storage upsert, and removal uses the Storage API rather than deleting database metadata directly.

Configure server-only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the frontend environment. `.env.example` documents both settings. The existing backend settings were copied into the ignored local frontend environment. `RECORD_PHOTO_DIRECTORY` is no longer used. No local photos existed when this integration was switched, so no file migration was needed. The old local-photo ignore rule is retained to prevent accidental commits of legacy files.

`ROAMIGO-backend/supabase/record-photo-storage.sql` configures the bucket and RLS policy separately from Prisma's application-schema migrations. It was applied to the configured Supabase project. The bucket is private, permits WebP only, and caps objects at 5 MB. Storage RLS requires an active account with ADMIN role and active Staff employment, and validates object names against existing Staff or Vehicle records. The security-definer helper uses an empty search path, fully qualified tables and restricted execute privileges. It checks database records, not user-editable JWT metadata. Existing unrelated policies are preserved.

Browser review before the storage switch confirmed photo headers, fallbacks and edit controls. Automated authorization, origin, file validation, shared portrait and metadata-normalization cases are saved in tests/admin-record-photos.test.mjs and now mock the Supabase storage boundary. Tests, lint, formatting, type checking and production build remain not run. Verification commands are deferred until requested.

After provisioning, read-only database verification confirmed `record-photos` is private, limits objects to 5 MB/WebP, and the storage authorization helper allows an active Admin session while rejecting an active Staff session. No application records or photo objects were changed during that verification.

## Validation on January 1, 2027

Frontend regression tests: 184 passed. Frontend ESLint, TypeScript (no emit), and production build passed. Backend unit tests: 612 passed; HTTP tests: 163 passed; standalone Sedan tariff cases: 3 passed. Backend lint and production build passed. Driver regression tests: 10 passed; lint, TypeScript and production build passed. The dedicated destructive PostgreSQL integration suite was not run because no isolated test database was configured.

Validation fixed fleet record type narrowing, effect-triggered state updates, stale Admin UI test mocks and capitalization expectations, and invalid ARIA on native category radios while retaining descriptive capacity errors. A live Supabase check exposed cached authenticated image responses after removal; downloads now use unique cache keys and a focused regression covers this behavior.

The final Supabase production-server round trip passed upload, download, replacement (changed bytes confirmed), removal and 404 after removal. A generated 16px solid-color image was used only on an existing synthetic Staff record with no prior photo; its empty-photo state was restored. The temporary verification server was stopped.

## Upstream merge validation

The resolved merge retains the incoming partner integrations, Custom Trip tariff validation, named Staff/Driver pickers, accounting recovery tools, responsive workspaces and shared nested-dialog Escape handling. The current Admin overview, policy layouts, directories, photo storage, skeletons and side drawers are preserved. Side placement is an opt-in extension of the shared Dialog, avoiding separate modal implementations.

Merged backend validation passed 635 unit tests, 163 HTTP tests, 3 standalone Sedan tariff cases, lint and production build. Merged frontend regression tests, lint and production build passed; dialog interaction cases also cover Escape isolation, busy dismissal protection and opt-in side frames. Browser reinspection was unavailable in this chat. The destructive PostgreSQL integration suites remain not run because no isolated test database is configured.
