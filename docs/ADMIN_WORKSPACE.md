# Administration workspace design

Administration uses the same portal foundation as Booking and Accounting:
`app/staff/staff.css`, `app/staff/polish.css`, the mobile navigation hook,
StaffIcon and PageHeading. Its fixed sidebar, active navigation, topbar,
workspace links and account summary follow those existing
patterns. AdminShell supplies Admin-specific navigation and identity labels.

All Admin routes remain protected by requireAdmin. This visual change does not
change API commands or permissions. Pricing retains its confirmation, active
and history tables, stale-confirmation handling and uncertain-result recovery.

Admin-specific CSS is scoped to .admin-portal. Booking, Accounting and customer
surfaces are not restyled by these rules. Existing shared components are reused
without new variants or changes to their public APIs. No new globally shared
component or showcase entry is introduced.

The sidebar reuses useMobileNavigation for off-canvas behavior, focus containment,
Escape dismissal, inert content and scroll locking. Workspace switching and
logout remain available in the sidebar. Overview and resource pages reuse
PageHeading instead of the customer-facing PageHeader.

The administrator presentation uses a consistent readable scale for headings,
labels, inputs, buttons and cards. Overview destinations are grouped into people
and fleet, services and pricing, and booking policies. Each whole card is a link.

Staff, Driver, Vehicle and Package cards show names, status and useful business
fields first. Full identifiers and original metadata remain available under
"Record details & references". Search explicitly filters the current page and
shows a result count. Create and edit actions open the existing shared Dialog
instead of pushing the list down the page. Editors retain all original fields,
route controls, validation and confirmations. Focus returns to the triggering
control after records finish refreshing.

Pricing separates its editor into labelled sections and displays active and
historical rates with clear currency values and status badges. Pricing and
payment history tables become labelled records at phone widths. Policy pages
separate current settings from the proposed changes and show a readable impact
preview. Confirmations reuse the shared Dialog, including its busy state and
focus handling.

Verification for this redesign: lint, production build (including TypeScript)
and all 165 existing automated tests passed. Browser checks use the production
frontend with an isolated synthetic backend, not live operational mutations.
They cover all eight administrator pages at 1440, 1024, 760, 390 and 320 pixels,
create dialogs, record-action dialogs, expanded details, search empty states,
conditional payment fields, confirmation layout, and mobile navigation. No page
or editor overflow or browser errors were observed. This verifies presentation
and interactions; it does not establish live backend mutation behavior or a
deployed Render release.
