# Vehicle category setup

Administrators manage categories at `/admin/vehicle-types`, available from the Administration sidebar and overview. This uses the existing authenticated backend category endpoints. New categories start inactive. Creating a category does not insert vehicles, Drivers or pricing.

## Configure a category

1. Open **Administration > Vehicle Categories** and create the required category. The supported names are Sedan, SUV, Van, Minibus and Bus. If it already exists, use its existing record.
2. Open **Pricing**, create a configuration using the approved Custom Trip base price, complete rate card, package vehicle surcharge, adjustment range and effective period. Review and confirm its activation. Inactive categories are available here so pricing can be prepared before customer visibility is enabled.
3. Open **Vehicles** and add actual fleet records with accurate plates, models and passenger capacities. Select the named category instead of copying a category ID. Inactive categories can be prepared here too.
4. Configure each vehicle's readiness and designated Driver using existing fleet controls. Check Driver readiness and licence details before accepting bookings.
5. Return to **Vehicle Categories**, choose **Activate Category**, review the confirmation and save.

Do not create placeholder fleet records or use arbitrary passenger capacities to make customer options selectable. Category activation can be reversed through **Deactivate Category**, which hides it from the customer catalog without deleting booking history.

## Availability and pricing

The customer catalog includes only active categories with at least one nondeleted vehicle. Passenger limits come from those vehicle records. Category visibility is not a promise of availability: pricing, capacity, vehicle/Driver eligibility and trip schedules are checked separately by the backend.

Custom Trip and Tour Package bookings use the same category cards. Cards show only categories returned by that catalog, with distinct Sedan, SUV, Van, Minibus and Bus icons. Missing categories are not displayed as unavailable placeholders. Categories with insufficient seats are disabled for the entered passenger count. Increasing the group size preserves the current draft and explains when a different vehicle is needed. Selection uses native radio controls with visible labels and keyboard behavior. No rates, vehicle records or passenger capacities are invented by the interface.

Prices can be changed later through **Pricing > Create replacement**. Review the effective period and confirm the switch. Previous configurations remain in history; existing saved quotes and bookings retain their quoted prices.

The Admin category list deliberately uses `admin/vehicle-types`, not the public booking-options list. It includes inactive and empty categories so administrators can complete their setup. Responses are validated and are not cached. Creation and status changes retain server-side Admin checks, strict command fields, same-origin checks and existing backend audit behavior.

No database inserts, pricing updates or category activation are performed by this frontend change. Existing Van records are unchanged.

## Isolated integration

The `integration/vehicle-options-sync` checkout is based on frontend `origin/development` at `625eef0`. It retains the shared booking wizard, live quotation, submission recovery, responsive Admin dialogs, named people pickers and complete tariff controls from that baseline. Original development folders remain separate and unchanged by this integration. Dependencies and ignored local environment files are not copied into the new checkout.

## Verification

User-run verification on December 10, 2026: all 41 focused tests passed, and the production build including TypeScript passed. After removing unsupported `aria-invalid` from native radio inputs, all seven customer vehicle tests passed again, lint passed with `--max-warnings=0`, and the production build including TypeScript passed again. Errors and capacity warnings remain linked through `aria-describedby`, with regression assertions covering those links. The user reported completing the customer browser checks for Sedan selection, passenger-capacity warnings and quotation in both booking flows. These browser checks were not independently observed. Dedicated keyboard, mobile, zoom and Admin browser checks remain unverified.

From the frontend repository:

```bash
node --test tests/admin-access.test.mjs tests/admin-vehicle-ui.test.mjs tests/operations-navigation.test.mjs
node --test tests/customer-vehicle-ui.test.mjs tests/package-booking-recovery.test.mjs
npm run lint
npm run build
```

The focused tests cover category parsing, the authenticated Admin list, creation and confirmed status changes, rejected forged fields, non-Admin access and navigation. UI cases cover labelled dropdowns, inactive category preparation, blocked submission when categories are missing or unavailable, and refresh recovery. Lint checks source rules; the build checks TypeScript and production compilation.

Customer cases cover catalog-only rendering, Bus, distinct icons, native radio labels, exact seat limits, capacity changes, empty catalogs and draft preservation in both booking flows. `/component-showcase` provides illustrative states only and does not write to the database.

Before using real data, manually check Admin, Staff and signed-out access, an empty category list, a failed category request with retry, category creation, inactive categories in vehicle/pricing dropdowns, and confirmed activation/deactivation. Check keyboard labels and mobile layout. Verify customer catalog visibility and a real quotation after completing approved fleet and pricing setup.

For customers, check Custom Trip and Tour Package selection using Tab, arrow keys and Space, plus mobile and 200% zoom. Increase passengers beyond a selected category's limit, select a larger category and confirm the schedule and notes are preserved. Confirm that inactive or missing categories do not appear and that the final quote still validates the actual vehicle/Driver schedule.

## Additional customer selection verification

Tests, lint, type checks, builds and browser checks: **not run**.

From the frontend repository:

```bash
node --test tests/admin-access.test.mjs tests/admin-vehicle-ui.test.mjs tests/operations-navigation.test.mjs
node --test tests/customer-vehicle-ui.test.mjs tests/package-booking-recovery.test.mjs
npm run lint
npm run build
```

The focused tests cover category parsing, the authenticated Admin list, creation and confirmed status changes, rejected forged fields, non-Admin access and navigation. UI cases cover labelled dropdowns, inactive category preparation, blocked submission when categories are missing or unavailable, and refresh recovery. Lint checks source rules; the build checks TypeScript and production compilation.

Customer cases cover catalog-only rendering, Bus, distinct icons, native radio labels, exact seat limits, capacity changes, empty catalogs and draft preservation in both booking flows. `/component-showcase` provides illustrative states only and does not write to the database.

Before using real data, manually check Admin, Staff and signed-out access, an empty category list, a failed category request with retry, category creation, inactive categories in vehicle/pricing dropdowns, and confirmed activation/deactivation. Check keyboard labels and mobile layout. Verify customer catalog visibility and a real quotation after completing approved fleet and pricing setup.

For customers, check Custom Trip and Tour Package selection using Tab, arrow keys and Space, plus mobile and 200% zoom. Increase passengers beyond a selected category's limit, select a larger category and confirm the schedule and notes are preserved. Confirm that inactive or missing categories do not appear and that the final quote still validates the actual vehicle/Driver schedule.
