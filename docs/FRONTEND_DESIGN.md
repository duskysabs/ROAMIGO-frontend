# ROAMIGO Frontend Design Guide

This guide defines the shared visual and interaction rules for customer-facing ROAMIGO pages. The live reference is available at `/component-showcase` while the application is running.

## Working agreement

1. Search `components/ui/` and `/component-showcase` before creating interface code.
2. Reuse an existing shared component when it already owns the same behavior and appearance.
3. Extend a shared component with an optional variant when the need is reusable.
4. Keep one-off page composition close to its page or feature.
5. Discuss broad visual changes before changing global tokens, navigation, page widths, or shared components.

## Visual foundations

- Use the semantic colors declared in `app/globals.css`. Do not add arbitrary brand, feedback, or surface colors inside pages.
- Use `rounded-lg` for controls, `rounded-xl` for fields and alerts, and `rounded-2xl` for content cards.
- Use the shared `Button`, `Input`, `Textarea`, `FormField`, `Alert`, `Card`, `PageHeader`, and `EmptyState` components.
- Keep page content inside an appropriate centered maximum width. Existing public pages use `max-w-7xl`; forms and customer content use narrower containers.
- Use one primary action per section. Secondary actions should use the outline or quiet button variant.
- Preserve visible focus styles, labels, error messages, disabled states, and touch targets.

## Visual consistency guardrails

- Treat matching eyebrow text, badges, pills, headings, navigation, cards, and buttons as the same visual pattern across pages.
- Do not add decorative leading dots, bullets, circles, blobs, or status-like markers to eyebrow text, badges, pills, headings, or navigation labels.
- Use bullets and dots only when they communicate semantic list structure, status, progress, or selection.
- Do not add breadcrumbs to single-level customer pages. The primary navigation and active page heading already provide sufficient location context.
- Introduce breadcrumbs only as an approved site-wide navigation pattern applied consistently to every applicable page.
- Do not introduce a page-specific visual variant when an existing shared component or sibling-page pattern already covers the need.
- Compare sibling customer pages before changing headers, spacing, navigation, buttons, cards, or section labels.
- Feedback and Contact Us share `components/support/SupportPage.tsx`. Keep their layout and visual patterns aligned through that shared component.
- Decorative elements must communicate information or improve usability. Do not add ornament solely to make a page look more designed.

## Responsive expectations

- Design mobile-first and check the smallest supported viewport before requesting review.
- Avoid fixed content widths that overflow narrow screens.
- Allow action groups to wrap or stack when space is limited.
- Keep essential content and actions available without hover.

## Shared component changes

When adding or materially changing a shared component:

1. Keep the API typed and focused.
2. Add every meaningful variant and state to `/component-showcase`.
3. Update this guide when the change introduces a new convention.
4. Check keyboard focus, labels, disabled behavior, errors, and mobile layout.
5. Include screenshots in the pull request.

## Booking location field

### Online booking notice

Custom Trip and Tour Package forms load the backend booking advance policy through `useBookingAdvancePolicy`. `BookingAdvanceNotice` is a booking-feature composition of the existing Alert and Button, not a new global UI component. Calendars use the server-provided earliest departure date. Online customer date/time selections use Asia/Manila; staff face-to-face scheduling remains unchanged. Missing policy settings block progression and provide a retry without discarding the draft. The server validates the current policy on quote and submission requests. Policy rejection responses discard the invalid quote and return the customer to date selection.

Administrators manage the policy at `/admin/booking-policy` through existing PageHeading, Panel, Input, Button and Alert components. Concurrent edits reload the saved policy instead of overwriting it. Payment deadlines are independent.

The customer notice uses the shared informational Alert with a short advance-notice message and a separately labelled, human-readable earliest departure. Philippine time is explained once. Departure and return inputs are grouped with existing Card components. The booking notice ready, loading and unavailable states are available in `/component-showcase`, including a working retry example. No global component APIs or design tokens were changed.

In Custom Trip, the normal advance-notice reminder is shown only on Trip Details. Loading and policy-unavailable messages remain visible on later steps when they affect progression. Policy rejection messages still return the customer to date selection without discarding route or passenger details.

Verification for this feature: automated tests, lint, type checks, builds and browser validation have not been run.

### Route map preview

`BookingMapPreview`, `BookingMapCanvas` and `useRoutePreview` are booking-feature components, not a second global design system. They reuse Card, Alert and Button without changing those APIs. Route and review steps use `max-w-5xl`, with slightly more width given to location fields beside the map on desktop and above it on mobile; Trip Details stays compact. The preview stays in normal page flow, not sticky positioning. Autocomplete suggestions remain above the isolated map stacking context. The embedded map uses a bounded 256px height on mobile and 288px on larger screens. Duplicate address details are available through a native expandable section rather than an always-expanded list.

Only verified locations become pins. Pickup uses an outlined location icon, drop-off uses a flag and intermediate stops stay numbered. Form icons and map glyphs share the booking-feature `route-icons.ts` definitions through `RouteLocationIcon` and safe DOM marker construction. Map markers use an anchored pin silhouette, with a text legend and full accessible location labels. These examples appear in the existing booking map showcase. No globally shared icon APIs are changed. Road geometry and metrics come from the same backend response. Editing ordered location IDs immediately hides stale route data; requests are debounced, cancelled and version guarded. Review uses the normalized route returned with the quotation, not an independently recalculated line. Map or tile failure does not block backend route validation or discard form values.

The map is draggable immediately with pinch zoom and keyboard controls. Mouse-wheel zoom stays disabled so desktop page scrolling is not captured. Lock map disables pointer panning and touch zoom for customers who prefer to scroll through the map area; Unlock map restores them. Leaflet CSS is imported in the root layout. Text route lists remain available outside the map. Setup, provider attribution, deployment order and verification commands are documented in `docs/BOOKING_MAP.md`. `/component-showcase` includes labelled synthetic examples through `BookingMapShowcase`. No automated checks or browser verification have been run for issue #61 yet.

Map bounds use fractional zoom levels and account for marker height. Nearby markers form a labelled place-count group at the current zoom rather than overlapping or moving individual coordinates. Selecting a group zooms to its locations and exposes their text details; coincident locations remain available in the group popup. Show all locations/Show entire route restores the whole selection. Locking changes interaction handlers without resetting the map view, and resizing refreshes tiles without refitting the viewport. Incomplete-route guidance explains that empty intermediate stops must be selected or removed before drawing the road route.

All Custom Trip location roles are Cebu-only. Search and authoritative place-ID resolution validate provider administrative metadata on the backend, including the independent cities of Cebu, Mandaue and Lapu-Lapu. The frontend requires the returned `serviceArea: CEBU_PH` marker and sane Cebu coordinates before displaying pins or accepting a selection. Older selections retain their text but must be chosen again. The search rectangle and map pan limits are presentation safeguards, not substitutes for backend validation.

### Guided route form

LocationField displays verified selections as a short name plus a wrapping full address and a labelled Change location button. Changing a location clears its selected ID and focuses the search input. Selecting a suggestion focuses the replacement Change location control. Search suggestions show both the short name and full address. Status announcements remain available without repeating a visible confirmation beneath every selected card.

TripRouteStep uses conversational field labels and a single Cebu search instruction. Optional stop activities are inside native details disclosures. Activity values remain in the draft when collapsed, and activity errors open the applicable disclosure. Customers do not enter per-stop durations. TripField's opt-in `readable` setting increases booking-feature labels and errors without changing existing consumers' sizing. Route inputs and supporting text use 16px text; selected names use 18px text. Existing shared Button, Input, Card and Alert APIs and global tokens are unchanged.

View larger map opens the booking-specific BookingMapDialog, using a native modal dialog, shared Button and the existing map canvas. Escape and Close map dismiss it; cleanup restores page scrolling and prior focus. Form editing is not dependent on the map. Show entire route restores the overview, and Lock map remains available for touch scrolling. Endpoint symbols and intermediate stop numbers are consistent in form, map and review.

Booking date rows opt into TripDatePicker's long display format, such as `12 December 2026`; birth-date consumers keep their existing compact display. Review and quotation expiry explicitly identify Philippine time (UTC+8). Map driving-time summaries use the opt-in long duration format, while existing compact consumers are unchanged. No family-specific notes guidance or service promises are added.

BookingRouteShowcase adds working selected-address, change-location, stop-disclosure and error examples under `/component-showcase`, using local synthetic search results. Existing calendar and map showcase sections exercise the long-date and larger-map features. Regression cases are in booking-route-ui.test.mjs, booking-calendar.test.mjs and route-map.test.mjs. Tests, lint, type checks, builds, browser checks and 200% zoom checks are not run for this UI update.

### Calendar interaction

Reuse `TripDatePicker` for all date fields. Booking consumers opt into `shortcut="earliest"` and a `minimumDateMessage`; birth-date inputs retain Today and their initial month/year controls. The popup has a visible field-specific heading, full accessible date labels, arrow-key navigation and focus restoration after selection or Escape. It is rendered in a portal, positioned within the visual viewport, and scrolls when space is limited. A disabled parent form closes the popup. Only an eligible selected date receives the filled primary highlight; today retains semantic `aria-current` without a red outline.

`TripDetailsStep` derives an immediate return-date/time warning without clearing customer input. The return calendar starts from the departure date or the policy minimum, whichever is later. `/component-showcase` includes working departure, return, invalid-range and birth-date examples through `BookingCalendarShowcase`. Tests, build, lint, type checks and browser verification for these changes are not run.

- Reuse `components/bookings/LocationField.tsx` for pickup, intermediate stops, and drop-off. It composes the shared `Input` and `Button` controls with the existing booking field wrapper.
- Search begins after 3 characters and a 450 ms delay. Requests are cancelled when input changes or the field closes. Editing a selected address clears the selected place ID.
- Arrow keys navigate suggestions, Enter selects, Escape closes, and Tab leaves the field. Loading, empty, selected, unavailable, and rate-limit messages are announced through a status region.
- Production search uses `/api/locations/autocomplete`, which forwards to the backend. Provider credentials stay on the backend.
- `/component-showcase` includes a working example with a local search adapter for suggestions, a slow response, no results, service errors, and rate limits. Example place IDs are never used in the booking flow.
- Tour Package pickup uses this same search control. Editing a selected address clears its place ID and requires another suggestion selection. The selected address is saved as a requested pickup / drop-off meeting point in booking notes. It does not alter the backend's fixed package itinerary or add transfer-distance pricing.
- `TripQuoteSummary` is reused by Custom Trip and Tour Package booking. Shared buttons, alerts, inputs, and cards retain their existing APIs.

### Booking review and payment

- Both forms use `BookingProgress`, `TripDetailsStep`, `TripReviewStep` and `TripQuoteSummary`. Details stay within `max-w-3xl`; route and review expand to `max-w-5xl`. Packages derive estimated return from their duration and show a fixed itinerary separately from the requested meeting point.
- `useLiveQuote` waits 600 ms after a valid request snapshot changes. It aborts obsolete requests, ignores late results, hides prices that do not match the current draft and refreshes expired quotes. Quoting keeps the fields interactive. Errors provide an explicit retry. Quote updates pause during submission and uncertain-result recovery so the original quote and idempotency key remain available.
- The quote card reserves space for its price and route metrics. Amounts use tabular numerals. Customers confirm the current quote before choosing Proceed to payment. A changed quote requires confirmation again.
- The created booking determines whether checkout is available. Payment review blocks checkout. The checkout confirmation repeats the total and explains the test environment before opening PayMongo. Checkout requests have a timeout and retain conservative reload recovery after an uncertain response.
- The hosted checkout return route redirects to the booking details with a presentation flag. `PaymentResultDialog` displays server-recorded paid, pending, failed, refunded or unavailable states. Returning from checkout does not mark a booking paid. Pending and unavailable results offer a read-only status check.
- `Dialog` is exported from `components/ui`. It uses native modal focus containment, a labelled heading, Escape and a visible Close control, viewport-constrained scrolling and focus restoration. A pending command can temporarily disable dismissal.
- Dialog accepts optional `footer` and `size="wide"` props. A footer keeps header and actions fixed within the viewport while the middle section scrolls. External submit buttons must target the form's stable ID. Use wide for dense record details or long forms; existing consumers retain the default width and scrolling. BookingFlowShowcase includes a long editor, fixed actions and a simulated busy state.
- `TripTimePicker` opens this dialog with a radial clock, separate hour/minute modes, AM/PM, exact numeric input and Apply/Cancel. Clock controls support arrow-key focus movement. Editing stays local until Apply. Time changes do not animate.
- `BookingStatusBadge` uses informational tokens for active trip states, success for paid/completed, warning for pending/review, danger for failed/rejected/blocked, and neutral for cancelled/expired/unknown. Every pill includes a text label.
- Custom review uses the verified road route returned with its current quotation through `BookingMapPreview`. `RouteMap` reuses `BookingMapCanvas` for saved stop coordinates in package itineraries and booking details, including dispatched bookings. It does not claim live tracking or road routing. Ordered stop text remains available when map loading fails. Draft selections still require the verified service-area marker; saved locations are geographically bounded for display.
- `/component-showcase` includes the real clock, quotation states, customer status pills and dialog through `BookingFlowShowcase`.
- `TripPricingBreakdown` is a booking-feature composition reused by the quote panel and booking details. It displays the server's base price, included allowances, excess distance/time charges, minimum-fare adjustment and service total. The showcase uses explicitly labelled illustrative rates. The Admin pricing workspace reuses its existing fields, cards and activation dialog for complete per-category rate cards and a separate package surcharge. See `ADMIN_PRICING.md` for rollout requirements.

Verification for these changes: tests, lint, type checks and production build are not run. Run the focused booking tests and application checks before merge, then verify both booking flows and hosted checkout return at desktop and mobile widths.

## Pull request expectations

- Explain which shared components were reused or extended.
- Include desktop and mobile screenshots for visible changes.
- Confirm that the change does not introduce unapproved decorative markers, breadcrumbs, or page-specific pattern variants.
- Call out intentional deviations from this guide.
- Run the repository lint and build commands before merge.
- Avoid mixing a broad redesign with unrelated feature work.

## Password recovery

Authentication recovery reuses existing Alert, Button, Card, FormField, Input and PasswordInput components. RecoveryPanel is an auth-feature composition, not a new global component. Forgot password links are available from the shared customer/staff login form. The public request page uses a generic confirmation; the reset page distinguishes explicit link verification, new-password entry, success, invalid/expired links and uncertain updates. Controls remain labelled and keyboard accessible. No new global UI APIs or tokens are introduced. See `docs/PASSWORD_RECOVERY.md` for required Supabase setup, security boundaries and unexecuted checks.

## Operations navigation

Administration, Booking and Accounting use the feature-level `OperationsShell` with labelled sidebar groups, the existing Staff icon set and mobile navigation behavior. Reuse this shell for operational pages instead of adding workspace-switch links or a separate sidebar. Keep server access checks and feature-specific data providers in their existing layouts. See `docs/OPERATIONS_WORKSPACE.md` for role and verification details.

## Operations usability

- The active sidebar group starts expanded. Administration, Booking and Accounting group buttons remain keyboard accessible and expose their expanded state. Collapsed links are excluded from focus navigation.
- Keep search and filters close to the page they affect. The shared topbar identifies the section and page rather than presenting a broad search without matching behavior.
- Reuse `StaffUI` page headings, panels, metric cards and badges. `Stats` supports opt-in `loading` and `unavailable` states; never substitute a zero count for either state.
- Operational badges recognize underscore-separated and display labels. Active trip states use informational styling, completion uses success, blocked/failed states use danger, pending states use warning, and unknown states use neutral styling.
- Tables wrap long references, retain legible body text and preserve the existing labelled mobile row pattern. Keep primary actions reachable on narrow screens.
- Native checkbox sizing and row labels must remain compact inside the Staff form styles. Every evidence field needs a matching label and stable ID.
- `/component-showcase` includes interactive metric loading/error examples and operational status badges through `OperationsUIShowcase`.

## Operations record views

`RecordsWorkspace` and `WorkspaceViews` are feature compositions of existing Button, Alert, StaffUI Panel/Modal/Badge/Stats and labelled tables. They own the calendar, drill-down and report layout rather than adding globally shared components. Payment deadline badges use warning for Due within 3 days and danger for Overdue; both are represented in OperationsUIShowcase. See OPERATIONS_RECORDS.md for data semantics and verification status.

Operational directories, accounting queues and record pages share the scoped
`components/operations/workspace.css` composition: readable fields, wrapping
actions, 44px controls and consistent heading/filter/content order. Fleet and
Customer cards use `WorkspaceCards` and `WorkspaceFields`; notifications use
`NotificationInbox`. These reuse the existing Card, Button, Badge and semantic
tokens. Below 760px, the booking calendar presents a daily agenda with explicit
day navigation and booking actions. Desktop retains the month view.

`StaffUI.Modal` delegates to the shared native `Dialog`, keeping its existing
title, children, onClose and wide API. Optional placement and dismissible props preserve side drawers and save protection. Busy and footer props provide
pending-action dismissal protection and fixed actions. The default footer is
Close details. Forms with footer submit buttons use a stable form ID. Use
explicit Close or Escape to dismiss, and preserve focus when refreshed rows
replace the original trigger. OperationsUIShowcase includes default/wide long
dialogs, simulated saving, directory and notification examples.

The receipt booking picker is an accounting-feature composition using existing
booking reads. Show the customer's name, schedule, route and full quote before
receipt evidence; retain selection through search errors. The operator enters
the exact amount. See OPERATIONS_RECORDS.md for URL-state conventions,
verification and the boundary between presentation checks and live financial
verification.

Online booking details compose existing operational controls for provider
reconciliation and unpaid checkout expiry. Financial commands share an
operator-scoped recovery provider inside OperationsShell; pending requests appear
inline and survive refresh, with explicit retry and fixed original values. See
ACCOUNTING_RECOVERY.md for the command, account and browser-storage boundaries.
The shared Dialog contains Escape cancellation within the top dialog, preserving
booking details and focus underneath nested payment support. The operations
showcase includes a nested confirmation example; its public API is unchanged.

## Partner integrations

Admin Integrations reuses the portal shell and existing PageHeading, Card, Button, Input, FormField, Alert, EmptyState and Dialog. Read-only catalog keys have explicit expiry, a one-time secret view, usage metadata and named revocation confirmation. No shared component APIs changed. See docs/ADMIN_INTEGRATIONS.md for access boundaries and rollout. Browser, mobile and keyboard checks are not run for this addition.

## Vehicle categories

Admin category management reuses OperationsShell, PageHeading, Badge, Card, Button, Alert, FormField and Dialog. Vehicle and pricing editors select named categories, including inactive categories being prepared. Unverified or empty category lists block vehicle creation and category-dependent edits, with refresh recovery. The existing named people pickers, dialog footers, tariff fields, confirmations and server authorization remain unchanged. No globally shared components or shared component APIs were added.

Customer Custom Trip and Tour Package flows use the booking-feature VehicleCategorySelector and VehicleCategoryIcon. They render only the actual catalog, retain native radio keyboard behavior and label each category's seat limit. Capacity warnings preserve the draft instead of silently changing vehicles. The package flow retains its fixed duration and calculated return, while Custom Trips retain editable return dates. Existing live quoting and uncertain-submission recovery are preserved. BookingVehicleShowcase demonstrates selection, capacity and empty states in `/component-showcase` without database writes. See `docs/VEHICLE_CATEGORIES.md` for setup and user-run checks.

User-run integration verification on December 10, 2026: all 41 focused tests and the production build including TypeScript passed. After the native-radio ARIA correction, all seven customer vehicle tests, lint with `--max-warnings=0` and the production build including TypeScript passed again. The user reported completing the customer booking smoke checks; these were not independently observed. Dedicated keyboard, mobile, zoom and Admin browser checks remain unverified. Earlier verification entries describe their own changes, not this addition.

## Trip review layout

Custom Trip review places the schedule, group and ordered route in the main column, with a non-sticky map and a single quotation panel alongside it on desktop. On narrow screens these sections follow the same reading order in one column. Departure and return use stacked, divided rows with separate date and time lines, followed by a compact passenger and vehicle row. The time zone is explained once. Place names lead each stop, while labelled native disclosures retain the full addresses. Activities and multiline notes remain visible. Quiet edit buttons reopen the existing steps without changing the draft. Package review reuses these summaries and labels its route action Edit meeting point because the itinerary is fixed. Its operator-configured stop durations remain visible.

The map's opt-in `review` presentation omits duplicate metric and address lists because the adjacent route and quotation already own that information. The default route-step map retains both. Review uses smaller controls without changing panning, zoom, locking, larger-map dismissal or tile recovery. Distances and driving times appear in the current quotation, and its complete server-provided price breakdown is available through a disclosure. The quote confirmation remains tied to its quote ID. Updating quotations block confirmation and submission; uncertain-result recovery remains outside the disabled details fieldset. The reservation and payment explanation appears beside the submission action instead of a separate repeated notice.

This change reuses Card, Button, Alert, TripPricingBreakdown, RouteLocationIcon, VehicleCategoryIcon, BookingMapCanvas and BookingMapDialog without changing global shared component APIs or styles. BookingReviewShowcase adds a synthetic full-review example with ready, updating, unavailable and recovery states to `/component-showcase`. It creates no quotations, bookings or payments. Backend pricing, departure/return validation, live quote endpoints, idempotency and payment handling are unchanged.

Custom Trip stop details now accept activity notes only. Legacy per-stop duration values are cleared when restoring a login draft and ignored during validation, note serialization and quotation. Requests retain the backend's ordered `routeStopMinutes` array with zero values for every location. This means no per-stop duration is declared; it does not promise instantaneous stops or change the requested departure/return schedule. The reserved schedule still drives server-side time pricing and must accommodate the verified driving route. Fixed package itinerary durations and Admin configuration are unchanged.

Verification for this cleanup: tests, lint, type checks, builds and browser checks are **not run**. Existing validation records above apply to earlier changes. From the `feat/trip-review-ui` checkout, install dependencies and run:

```bash
npm ci
node --test tests/booking-route-ui.test.mjs tests/booking-controls.test.mjs tests/custom-trip-review.test.mjs tests/package-booking-recovery.test.mjs tests/live-quote.test.mjs tests/custom-trip-pricing.test.mjs
npm run lint -- --max-warnings=0
npm run build
```

Check `/component-showcase` and both customer booking flows at desktop and phone widths and at 200% zoom. Verify full-address and pricing disclosures, edit/back draft retention, map controls, quote refresh and retry, per-quote confirmation, and recovery after an uncertain submission using isolated test data. Do not treat this presentation cleanup as approval of operating rates or a verified live payment.

## Admin vehicle categories

Vehicle Categories reuses AdminWorkspace, StaffUI PageHeading and the existing Card, Button, Alert, EmptyState, FormField and Input components. The feature-local field renderer supports named category choices and labelled hints instead of manual category IDs. Inactive categories remain selectable in vehicle and pricing setup, with their status stated in the option label. Missing or unavailable category data blocks vehicle submission and supports retry through Refresh records. No global component APIs, tokens or showcase variants are changed. Setup and unexecuted verification commands are documented in VEHICLE_CATEGORIES.md.

## Customer vehicle categories

Custom Trip and Tour Package bookings reuse the booking-feature VehicleCategorySelector. It renders the backend's actual customer catalog, including Bus when returned, without adding unavailable placeholder categories. Native labelled radios provide browser keyboard selection inside a fieldset. Cards use existing semantic tokens, wrapping 18px names, 16px capacities and distinct decorative SVG silhouettes. Passenger changes disable undersized choices and explain when a current selection no longer fits, without clearing the draft. Missing catalog data and removed selections have explicit messages. Backend quotation and allocation remain authoritative.

VehicleCategorySelector reuses Alert; BookingVehicleShowcase reuses Button, Card and PassengerCounter. No globally shared component APIs or design tokens were added or changed. `/component-showcase` includes isolated illustrative categories, a single-category catalog, an empty catalog, selection errors and interactive passenger changes. Tests, lint, type checks, builds and browser verification are not run. See VEHICLE_CATEGORIES.md for commands and setup requirements.

TripDetailsStep retains the upstream optional `durationMinutes` contract for the newer Tour Package wizard. With that prop, the return time is a read-only Card computed by the caller; without it, Custom Trip keeps the editable return controls. The vehicle selector and draft values are preserved in both modes. Focused contract cases are included in customer-vehicle-ui.test.mjs and have not been run. This compatibility change does not itself merge the latest booking wizard or Admin redesign.

## Operations drawers

Reuse StaffUI `Modal` with `placement="side"` for booking details, record drill-downs and staff resource details. Multi-field Admin editors use the same drawer; package route editors and booking details opt into `wide`. Short confirmations and single-field Admin actions remain centered.

The side variant anchors to the right, fills the viewport height and keeps its labelled header outside the scrolling body. On mobile it fills the screen. Native modal focus containment, Escape, Close, body scroll locking and focus restoration use the shared Dialog. Escape stops propagation so a nested confirmation does not dismiss its parent. Admin saving disables dismissal with `dismissible={false}`. The side variant does not blur the underlying list.

OperationsUIShowcase includes working standard and wide drawers with long content, plus a centered confirmation. No new globally shared component is introduced. Desktop browser verification confirmed the booking drawer opens on the right, loads live details, scrolls its body with the header visible and closes with Escape. Admin form interaction and mobile browser checks: not run. Automated tests, lint, type checks and builds: not run.

## Administration overview

AdminOverview composes existing PageHeading, Card, Alert, Button and StaffIcon components. Four linked summary cards use real counts with explicit loading and unavailable states. Needs attention uses semantic warning/danger tokens and links to existing management pages. Its clear state is limited to the checks that completed. Management links are grouped into People, Fleet & catalog and Booking rules, with functional icons and trailing arrows instead of repeated Manage buttons. The grid reduces to two summary columns and one management column on narrower screens. See OPERATIONS_WORKSPACE.md for count definitions and verification status.

## Payment policy settings

PaymentPolicyWorkspace uses a two-column desktop layout with the form on the left and the active-policy summary and live preview on the right. The columns stack below 1,100px, with policy history below. The form retains conditional fixed-time/grace inputs. Reuse existing Panel, FormField, Input, Alert and Button components. Place Review changes and Cancel in a dedicated footer rather than inside the input grid. Keep policy history collapsed by default with a native disclosure. Preserve the centered confirmation for activation and the read-before-retry recovery flow. See PAYMENT_POLICY.md for behavior and verification status.

## Admin capitalization

Use title case for Admin page and section headings, field labels, navigation labels, dropdown prompts/options and action buttons. Keep descriptions, help text, errors and policy explanations in sentence case. Preserve acronyms and units such as ID, PHP and km/L. Capitalize display labels directly; do not change backend field names, enum values, paths or user-entered record names.

## Booking notice settings

BookingPolicyWorkspace reuses the policy settings grid, card spacing and field/action styling from Payment Policy. Edit Booking Notice appears on the left; Current Policy and the live earliest-departure preview appear on the right and stack on smaller screens. FormField, Input, Panel, Badge, Alert and Button remain shared components with unchanged APIs. Date-only values use readable Philippine calendar dates, while version checks remain in the save request. The header has no persistent reload action. Retry appears only when a failed or uncertain load/save requires reloading verified state. Cancel restores the loaded value. Save Changes remains direct, with no confirmation modal.

## Loading skeletons

`components/ui/skeleton.tsx` extracts the customer view's neutral pulsing placeholder into the exported Skeleton primitive. It renders an aria-hidden span and disables animation for reduced-motion preferences. Customer My Bookings and Plan a Trip loading views reuse this primitive without changing their page structure.

Reuse WorkspaceSkeleton for operational loading regions. Its dashboard, table, cards, form, detail, policy, calendar, report and lines variants preserve approximate content structure with no sample values or interactive placeholder controls. A loading region has one status announcement and aria-busy; its visual shapes are hidden from assistive technology. WorkspaceLoading chooses the route-level variant while the existing sidebar and topbar stay mounted. Client data loads reuse the same layouts. Admin and Staff metric loading states use Skeleton instead of placeholder numbers. Error, empty, permission and write-progress states retain their existing behavior.

The existing OperationsUIShowcase includes all nine layouts as real working examples. Admin, Booking and Accounting route boundaries, client records, booking drawers/reviews, profiles, policy forms, pricing and customer searches use the shared components. Route mapping regression cases are saved in tests/workspace-loading.test.mjs. Browser review confirmed the showcase renders the shared layouts, the policy skeleton stacks at 390px, and the table, calendar and detail skeletons have no internal horizontal overflow at 390px. Complete route-by-route browser coverage, reduced-motion emulation, automated tests, lint, type checks and production build: not run. Commands are deferred until requested.

## Staff directory

Use StaffDirectory for Admin staff management. It composes existing PageHeading, Panel, Input, Button, Badge, Modal, WorkspaceSkeleton and EmptyState components, and reuses AdminEditor for writes. Desktop uses compact rows; mobile uses labelled row cards. Keep IDs out of the primary directory and inside the details drawer's Technical References disclosure. The shared badge recognizes Suspended as warning; OperationsUIShowcase includes Active, Suspended and Inactive examples. Server-backed search/filter behavior and verification status are documented in OPERATIONS_WORKSPACE.md.


## Admin fleet directories

FleetDirectory applies the Staff directory pattern to Vehicles and Drivers. All three use the same `admin-directory` filter, table, action, pagination, and mobile card styles in admin.css. Existing PageHeading, Panel, Input, Button, Badge, StaffIcon, Modal, WorkspaceSkeleton and EmptyState components are reused. AdminEditor continues to own writes and confirmations. No globally shared component APIs or tokens were added.

Vehicles shows model/year/color, plate, category, passenger capacity, designated driver and readiness. Drivers shows name/contact, licence/expiry, paired vehicle and readiness. Keep technical identifiers in each drawer's collapsed Technical References section and management actions inside the drawer. The Vehicles header links to Vehicle Categories rather than rendering the category IDs above the list. Neither directory has a persistent refresh button. Search and supported filters run before server pagination; retry is available for errors. Route skeletons use the table layout.


## Admin record photos

RecordPhoto, RecordIdentity and RecordPhotoEditor are shared within the Admin feature. Staff and Driver summaries use a 96px portrait (80px on mobile), name and status with initials as a fallback. Vehicles uses a landscape photo above the model, plate and category; the missing-photo placeholder is shorter. Pairing sections use compact thumbnails. The shared Input, Button, Alert, Badge, StaffIcon, Panel and Modal components retain their APIs. Images load directly through an authenticated endpoint using unoptimized Next Image. Photos appear only in drawers and editors, keeping directory tables compact.

Existing record edit forms expose Upload Photo, Replace Photo and a confirmed Remove Photo action. Driver portraits use the linked Staff photo. Photo changes save immediately and independently of form fields, as stated beside the controls. Upload progress prevents form submission and drawer dismissal. Photos for newly created records can be added after the record is saved. Initials and vehicle placeholders are visible while images load and if photos are absent or fail to load. No stock photos or invented identities are seeded.

Record photos are persisted in a private Supabase Storage bucket and proxied through authenticated Admin routes. Upload controls and photo fallbacks retain the same interface. See OPERATIONS_WORKSPACE.md for environment settings, bucket policy setup and verification status.
