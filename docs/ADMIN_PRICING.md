# Pricing administration

The Pricing workspace reuses Button, Card, Alert, EmptyState, FormField, Input
and the portal PageHeading. Its native confirmation dialog is feature-specific and uses
the existing semantic color, spacing and radius tokens. No globally shared
component or showcase API changed.

Active configurations and configuration history use separate tables. History
contains inactive drafts as well as previously used pricing; it is not a full
mutation audit log. Vehicle categories use readable labels rather than UUID
entry. Table overflow is contained on narrow screens.

Creating a replacement saves a new inactive version. If its effective period
includes the current time, a modal shows the new rate, adjustment, dates and
overlapping configurations to be deactivated. Confirming uses the atomic
switch endpoint. Keeping it inactive leaves the existing pricing unchanged.
Future-dated configurations remain inactive until an Admin activates them
during their effective period; there is no background activation scheduler.

The switch affects only overlapping configurations for the same category.
Existing quotes and bookings keep their stored prices. Previous configurations
do not resume automatically when a replacement expires. Conflicting concurrent
changes require a refresh and another review. Uncertain saves disable retry
until the Admin refreshes and checks the persisted records.

The dialog traps focus natively, starts focus on Close, supports Escape when
idle and prevents dismissal while a request is in progress. On close, focus
returns to the Pricing header. Loading, empty, error and recovery states are
provided by the workspace.

## Custom Trip rate cards

Each vehicle category has a separately configured Custom Trip base price,
minimum fare, included kilometres, included reserved minutes, excess kilometre
rate and excess hourly rate. All five additional tariff fields must be provided
together. The Admin form requires a complete tariff and a separate Tour Package
vehicle surcharge. New configurations are saved inactive and require the existing
activation confirmation. No example amounts are installed as operating rates.

The baseline is the greater of the minimum fare and base price plus excess
distance and time charges. Reserved time covers departure through return,
including stops and waiting. Excess time is prorated by the minute. Charge lines
are rounded half up to centavos. Rates apply to the category rather than an
individual plate, driver or fuel type. Passenger count remains a capacity and
availability input and does not multiply the vehicle price.

Legacy configurations remain in history and retain their existing package
surcharge through the previous base rate. They are marked as missing Custom Trip
rates, and new Custom Trip quotations require a complete replacement rate card.
Previously issued quotes and accepted bookings retain their saved prices.
Changing the Custom Trip base price does not change the separate package vehicle
surcharge. Adjustment percentage bounds are retained for future pricing work;
this baseline applies no demand adjustment.

Customers see the server calculation in quotation review and booking details.
Trips exceeding 24 hours require Staff quotation. Tolls, parking and separately
agreed charges are excluded from the displayed trip service total. The system
does not calculate or collect those extras automatically.

Deploy the backend migration `202612100001_custom_trip_rate_cards` before the
dependent frontend. An Admin must enter approved rates for each active category,
review the package surcharge and confirm activation before accepting new Custom
Trip quotations. Tests, lint, type checks, build, migration execution and browser
verification for these rate-card changes are not run.

## Earlier verification

Backend switch authorization remains enforced by the Admin route and the
transaction-level operator check. Authored coverage includes stale confirmations,
future-period rejection, idempotent activation, audit rollback and concurrent
replacement. The frontend proxy tests cover explicit confirmation, UUID lists,
unknown fields and the allowlisted switch endpoint.

November 24 verification: the user ran all six Admin proxy tests, lint and the
production build successfully. Backend checks passed 12 unit tests, nine HTTP
tests, lint and build. A fresh local PostgreSQL 17 database accepted all nine
migrations and passed all 20 integration cases, including switch rollback and
concurrency.

The browser confirmed a synthetic VAN switch from PHP 1200 to PHP 1300 and
restoration to PHP 1200. Active/history rows refreshed after each confirmation.
Database evidence showed activation/deactivation audits and unchanged hashes
of all stored booking and quote amounts. The PHP 1300 fixture remains inactive.
The modal, Escape dismissal, restored focus and 390px viewport fit were checked.
The PostgreSQL run emitted the existing pg concurrent-query deprecation warning.
