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
surfaces are not restyled by these rules. Editors reuse the shared Dialog's
optional footer layout: the title, close control and submit actions stay visible
while only the form body scrolls. Existing consumers without a footer retain
their layout. BookingFlowShowcase includes an interactive long-form example.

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

The common edit command is a visible button on each record. Less frequent
commands remain in More actions. Submit buttons identify the operation, such
as Save profile, Update licence and Save driver pairing. Native form validation
still applies to footer submit buttons through their form association.

Driver creation searches eligible staff by name or phone, with paginated named
selection. The administrator proxy forwards the backend's existing active
account, active employment and no-driver-profile filters. Vehicle pairing
searches named drivers and retains the current selection across searches and
errors. Selecting No designated driver clears the pairing. Actual record IDs
are submitted internally. Staff onboarding still requires the Auth user ID:
there is no existing application endpoint to search identities that do not yet
have a profile. Backend contracts and mutation authorization are unchanged.

Pricing separates its editor into labelled sections and displays active and
historical rates with clear currency values and status badges. Pricing and
payment history tables become labelled records at phone widths. Policy pages
separate current settings from the proposed changes and show a readable impact
preview. Confirmations reuse the shared Dialog, including its busy state and
focus handling.

Verification for this redesign: lint, production build (including TypeScript)
and all 172 automated tests passed after integrating the partner-key changes,
including named-search access and partner-key access checks. Browser checks use the production
frontend with an isolated synthetic backend, not live operational mutations.
They cover all eight administrator pages at 1440, 1024, 760, 390 and 320 pixels,
create dialogs, record-action dialogs, expanded details, search empty states,
conditional payment fields, confirmation layout, and mobile navigation. No page
or editor overflow or browser errors were observed. This verifies presentation
and interactions; it does not establish live backend mutation behavior or a
deployed Render release. Follow-up interaction checks verify external footer
validation, keyboard navigation and focus restoration, named-picker pagination,
selection retention after empty/error results, retry and UUID serialization,
explicit pairing removal, and route stop controls. These submissions use only
the isolated synthetic backend.
