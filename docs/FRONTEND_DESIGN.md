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

Verification for this feature: automated tests, lint, type checks, builds and browser validation have not been run.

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

- Both forms use `BookingProgress`, `TripDetailsStep`, `TripReviewStep` and `TripQuoteSummary` in a centered `max-w-3xl` form. Packages derive estimated return from their duration and show a fixed itinerary separately from the requested meeting point.
- `useLiveQuote` waits 600 ms after a valid request snapshot changes. It aborts obsolete requests, ignores late results, hides prices that do not match the current draft and refreshes expired quotes. Quoting keeps the fields interactive. Errors provide an explicit retry. Quote updates pause during submission and uncertain-result recovery so the original quote and idempotency key remain available.
- The quote card reserves space for its price and route metrics. Amounts use tabular numerals. Customers confirm the current quote before choosing Proceed to payment. A changed quote requires confirmation again.
- The created booking determines whether checkout is available. Payment review blocks checkout. The checkout confirmation repeats the total and explains the test environment before opening PayMongo. Checkout requests have a timeout and retain conservative reload recovery after an uncertain response.
- The hosted checkout return route redirects to the booking details with a presentation flag. `PaymentResultDialog` displays server-recorded paid, pending, failed, refunded or unavailable states. Returning from checkout does not mark a booking paid. Pending and unavailable results offer a read-only status check.
- `Dialog` is exported from `components/ui`. It uses native modal focus containment, a labelled heading, Escape and a visible Close control, viewport-constrained scrolling and focus restoration. A pending command can temporarily disable dismissal.
- `TripTimePicker` opens this dialog with a radial clock, separate hour/minute modes, AM/PM, exact numeric input and Apply/Cancel. Clock controls support arrow-key focus movement. Editing stays local until Apply. Time changes do not animate.
- `BookingStatusBadge` uses informational tokens for active trip states, success for paid/completed, warning for pending/review, danger for failed/rejected/blocked, and neutral for cancelled/expired/unknown. Every pill includes a text label.
- `RouteMap` uses Leaflet and OpenStreetMap tiles with attribution. It shows numbered stop locations on custom review, package itinerary and booking details, including dispatched bookings. It does not claim live tracking or road routing. Ordered stop text remains available when map loading fails.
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
