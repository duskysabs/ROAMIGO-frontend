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

Custom Trip and Tour Package forms load the backend booking advance policy through `useBookingAdvancePolicy`. `BookingAdvanceNotice` is a booking-feature composition of the existing Alert and Button, not a new global UI component. Calendars use the server-provided earliest departure date. Online customer date/time selections use Asia/Manila; staff face-to-face scheduling remains unchanged. Missing policy settings block progression and provide a retry without discarding the draft. Quote requests refresh the policy, and policy rejection responses discard only the invalid quote and return the customer to date selection.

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

TripRouteStep uses conversational field labels and a single Cebu search instruction. Optional stop activity and time fields are inside native details disclosures. Values remain in the draft when collapsed; validation errors open the applicable disclosure. TripField's opt-in `readable` setting increases booking-feature labels and errors without changing existing consumers' sizing. Route inputs and supporting text use 16px text; selected names use 18px text. Existing shared Button, Input, Card and Alert APIs and global tokens are unchanged.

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
- `TripQuoteSummary` is specific to the Custom Trip flow. Shared buttons, alerts, inputs, and cards retain their existing APIs.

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

## Admin vehicle categories

Vehicle Categories reuses AdminWorkspace, StaffUI PageHeading and the existing Card, Button, Alert, EmptyState, FormField and Input components. The feature-local field renderer supports named category choices and labelled hints instead of manual category IDs. Inactive categories remain selectable in vehicle and pricing setup, with their status stated in the option label. Missing or unavailable category data blocks vehicle submission and supports retry through Refresh records. No global component APIs, tokens or showcase variants are changed. Setup and unexecuted verification commands are documented in VEHICLE_CATEGORIES.md.

## Customer vehicle categories

Custom Trip and Tour Package bookings reuse the booking-feature VehicleCategorySelector. It renders the backend's actual customer catalog, including Bus when returned, without adding unavailable placeholder categories. Native labelled radios provide browser keyboard selection inside a fieldset. Cards use existing semantic tokens, wrapping 18px names, 16px capacities and distinct decorative SVG silhouettes. Passenger changes disable undersized choices and explain when a current selection no longer fits, without clearing the draft. Missing catalog data and removed selections have explicit messages. Backend quotation and allocation remain authoritative.

VehicleCategorySelector reuses Alert; BookingVehicleShowcase reuses Button, Card and PassengerCounter. No globally shared component APIs or design tokens were added or changed. `/component-showcase` includes isolated illustrative categories, a single-category catalog, an empty catalog, selection errors and interactive passenger changes. Tests, lint, type checks, builds and browser verification are not run. See VEHICLE_CATEGORIES.md for commands and setup requirements.

TripDetailsStep retains the upstream optional `durationMinutes` contract for the newer Tour Package wizard. With that prop, the return time is a read-only Card computed by the caller; without it, Custom Trip keeps the editable return controls. The vehicle selector and draft values are preserved in both modes. Focused contract cases are included in customer-vehicle-ui.test.mjs and have not been run. This compatibility change does not itself merge the latest booking wizard or Admin redesign.

## Operations drawers

Reuse StaffUI `Modal` with `placement="side"` for booking details, record drill-downs and staff resource details. Multi-field Admin editors use the same drawer; package route editors and booking details opt into `wide`. Short confirmations and single-field Admin actions remain centered.

The side variant anchors to the right, fills the viewport height and keeps its labelled header outside the scrolling body. On mobile it fills the screen. Native modal focus containment, Escape, Close, backdrop dismissal, body scroll locking and focus restoration use the existing shared dialog. Admin saving disables dismissal with `dismissible={false}`. The side variant does not blur the underlying list.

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
