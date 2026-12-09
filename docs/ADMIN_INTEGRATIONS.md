# Partner integrations

`/admin/integrations` uses the existing Admin shell and PageHeading, Card, Button, Input, FormField, Alert, EmptyState and Dialog. No global components or design tokens were added. Lists use wrapping cards to retain actions on narrow screens. Creation disables duplicate submissions, validates required name/expiry, and shows the returned secret once in a modal. Closing removes it from component state. It is not stored in browser storage or URLs. If a creation result is uncertain, refresh and revoke the orphaned key before creating a replacement. Revocation requires a named confirmation; keys are retained as revoked metadata.

The server proxy checks Admin authentication and same-origin mutation requests. The backend independently checks the actor inside each management transaction. No Admin token is sent to a partner. The only available permission is catalog:read. Rotation uses a newly created key followed by revocation of the old key. Expiry is the selected date at 23:59:59 Philippine time and must be within 365 days.

The first version lists the latest 100 keys. It exposes prefix, status, expiry, accepted-request count and last-used time. Database failures provide a refresh recovery path and block mutations until state is verified. No price data is included in partner responses while demo rates are configured.

Apply backend migration 202612100002_partner_api_keys before deploying this screen. No actual integration key has been created or shared as part of implementation. Browser/mobile/keyboard verification, tests, lint and build are not run. Check these before release, including one-time secret handling and denied non-Admin access.
