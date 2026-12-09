# Administration review, December 10, 2026

## Demo fleet

Twelve drivers and twelve paired Toyota vehicles were added to the configured
demo database. Each name ends in `(DEMO)`. There are three Innova, three Hiace,
three Coaster and three Fortuner records. Driver login is disabled for these
synthetic identities. New SUV and MINIBUS categories need approved pricing before
customer quotations are usable.

## Local fixes

- Category choices use the administrator catalog, including categories with no
  vehicles and inactive categories. Vehicle forms provide named category options.
- Failed catalog requests have a timeout and can be retried with Refresh records.
  Creation waits until the required data is available.
- Staff profile edits permit an omitted phone number and send explicit nulls when
  birth date or address is cleared. Staff creation still requires a phone number.
- Required numeric input cannot silently serialize an empty string as zero.
- Removing the last record on a page reloads the last available page.
- Vehicle details include category, model year, color, fuel, economy and driver
  name. Driver details identify the paired vehicle.
- Pricing effective dates consistently use Asia/Manila in display and submission.
- Payment-policy load failures do not masquerade as an absent policy. Fixed cutoff
  and grace fields appear and become required only for their selected modes.

The existing Button, Card, Input, Textarea, Alert, EmptyState, FormField and StaffUI
components are reused. No global component API, theme token or showcase changed.
Changes are local and have not been deployed.

## Verification

The existing deployed admin login and all eight admin GET resources returned
HTTP 200: staff, vehicles, drivers, packages, pricing, payment-policy,
booking-policy and vehicle-types. The deployed overview, staff, vehicles, drivers,
packages, pricing and both policy screens were inspected. The new driver names
appeared on the deployed Drivers screen. A subsequent deployed API check returned
twelve demo drivers and twelve demo vehicles, all paired and available, with three
of each model. The third demo Innova's color was corrected to Silver Metallic
through the deployed vehicle-edit endpoint, which returned HTTP 200 and the saved
color.

These live observations cover the previously deployed frontend. Browser
verification of the local fixes remains pending. Policy activation,
pricing replacement, employment changes, deletion and package mutation were not
performed as part of the visual inspection.

User-provided terminal output on December 10, 2026 shows all 13 administration
regression tests passed, with zero failures or skips. The scoped administration
lint command and standalone TypeScript check produced no reported errors. The
Next.js 16.4.6 production build compiled successfully, completed its TypeScript
step and generated all 51 static pages. These checks were run by the user and
were not rerun during this review. Git reported LF-to-CRLF conversion warnings,
which did not prevent the build from completing.

Verification commands, from the frontend directory:

```bash
# Regressions for authorization, category choices, clearing fields and Manila dates.
node --test tests/admin-access.test.mjs tests/admin-forms.test.mjs

# Lint the changed administration source.
npx eslint 'app/api/admin/[resource]/route.ts' components/admin/AdminWorkspace.tsx components/admin/PaymentPolicyWorkspace.tsx components/admin/PricingWorkspace.tsx lib/admin/config.ts lib/admin/forms.ts

# Verify application types and production compilation.
npx tsc --noEmit
npm run build
```

The working tree already contains Custom Trip pricing changes. Their backend
migration and approved rate setup remain prerequisites for deploying the combined
frontend. See [Pricing administration](ADMIN_PRICING.md).
