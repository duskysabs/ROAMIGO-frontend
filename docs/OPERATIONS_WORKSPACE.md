# Operations workspace

Booking and Accounting share `components/operations/OperationsShell.tsx`, including the sidebar, identity, mobile drawer and sign-out. Sidebar groups reflect operational responsibilities, not separate backend roles. Navigation is declared in `lib/operations/navigation.ts`.

- Verified STAFF and ADMIN accounts can use both groups. Only ADMIN sees the Administration link.
- Existing `/staff` and `/accounting` URLs, bookmarks, login destinations and server checks remain valid.
- Booking and Accounting retain their own overview pages. Live record views and consolidation are documented in OPERATIONS_RECORDS.md.
- Customer and Driver accounts remain outside these workspaces. Sidebar visibility does not grant access; server layouts, pages and API routes still enforce authorization.
- The sidebar scrolls independently so all groups remain reachable on short screens. The existing mobile focus trap, Escape handling, backdrop and close controls are reused.

Booking and Accounting are responsibilities shared by Staff and Admin, not separate backend roles. See OPERATIONS_RECORDS.md for the current payment record views and their verification status.

## Verification

User-run verification passed on December 3, 2026: 8 focused navigation and Staff-access tests, lint, and the production build including TypeScript. Browser verification has not been run for this change. Before release, check Staff and Admin, booking detail deep links, Accounting routes, sidebar scrolling and the mobile drawer at 390px.

## Shared notifications

Notifications has one sidebar entry at `/staff/notifications`, outside the Booking and Accounting groups. Both header shortcuts target this inbox. The previous `/accounting/notifications` URL redirects to it. Category and read-status filters are sent to the backend before pagination. Marking the entire inbox read applies across all categories, including records outside the current filters.

## Entry URLs

Use `/operations` to enter the Booking and Accounting workspace, or `/admin` to enter Administration. Signed-out visitors are sent to the shared login form with the appropriate destination. `/operations` uses the existing Staff authorization check and opens `/staff` after login. Administration remains restricted to Admin accounts.
