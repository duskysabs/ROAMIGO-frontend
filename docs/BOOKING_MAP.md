# Custom Trip route map

Implements frontend issue #61. The map is a display layer only. Geoapify routing, pricing and booking validation remain on the backend. No draggable pins, click-to-select locations, stop optimization, tracking or Tour Package maps are added.

## Dependencies and data

Leaflet 1.9.4 is loaded asynchronously in the browser; its CSS and licence attribution are retained. `BookingMapPreview` uses existing Card, Alert and Button components. `route-map.ts` validates bounded LineString/MultiLineString geometry and converts GeoJSON longitude/latitude pairs to renderer latitude/longitude pairs. Selected addresses are inserted as DOM text, never interpolated into HTML.

The route controller sends ordered place IDs only through `/api/routes/preview`. Requests wait 500 ms after location changes and are cancelled/version guarded. A matching successful response is reused while selections are unchanged. A single in-memory response is retained per mounted form, not persisted or logged. The new key hides old geometry and metrics immediately. Rate-limited retries wait for the indicated period (60 seconds when the backend does not supply one). A failed or malformed response is recoverable without deleting the draft.

The viewport fits selected coordinates and road geometry using fractional zoom. Nearby markers are represented by a distinct place-count group, with click/keyboard activation to zoom in and a text popup. Actual individual marker coordinates are unchanged. Show all locations/Show entire route restores the overview. Dragging and touch zoom are enabled immediately. Lock map lets customers scroll through the map on touchscreens; mouse-wheel zoom is always off. Locking does not recreate the map or reset its viewport. Resizing invalidates the tile size without refitting the route. Leaflet CSS loads from the root layout rather than a client-only component.

The preview card is not sticky. View larger map opens a native booking-feature dialog with a larger copy of the same selected pins and route. It does not request a second route calculation. Escape and Close map dismiss the dialog and restore focus and page scrolling. The embedded map stays mounted. Location cards wrap full addresses and provide Change location; optional stop details stay collapsed until opened or an error needs attention. Driving time uses full words. No family-specific guidance is added.

Pickup, intermediate stops and drop-off must be in Cebu, Philippines. Backend autocomplete applies a Philippine/Cebu search envelope and filters by provider administrative metadata, not address substrings. Resolving an outside-Cebu place ID fails with `LOCATION_OUTSIDE_CEBU` before routing or pricing. Frontend pins and route snapshots require `serviceArea: CEBU_PH` with sane local coordinates. Legacy selections retain their text but must be selected again. A stored Custom Trip quote without server-owned Cebu evidence must be replaced before submission. This does not change existing bookings or approved Tour Packages.

Before review, successful backend route validation is required. The backend Custom Trip quote response must include `route`: geometry, resolved ordered stops with place IDs, distance and duration. The review map switches to that quote route and checks its stop IDs and metrics against the quote. This prevents showing a preliminary route as though it were the final quoted evidence. Map loading, tile loading and rendering errors are independent from routing success and do not block submission.

## Tile configuration

Default development tile source: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, with visible OpenStreetMap contributor attribution. Default browser caching and referrer behavior are retained. No tile proxy, offline download or tile prefetch feature is included.

For another provider, configure all three browser-visible build-time values:

- `NEXT_PUBLIC_MAP_TILE_URL`: HTTPS template containing `{z}`, `{x}` and `{y}`.
- `NEXT_PUBLIC_MAP_ATTRIBUTION_TEXT`: provider/data attribution, plain text.
- `NEXT_PUBLIC_MAP_ATTRIBUTION_URL`: HTTPS attribution/licence link.

If a provider requires a browser key, obtain a separate origin-restricted browser key with an appropriate quota. Never copy the backend Geoapify key into a public variable. Changing these variables requires rebuilding/restarting FE. Invalid custom configuration produces a recoverable map-display error.

Review the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) before deployment. Public OSM tiles are best-effort shared infrastructure; choose an appropriately provisioned provider for production traffic. The browser contacts the configured tile provider, which can infer the viewed area from tile requests. Do not log customer addresses, coordinates or provider credentials.

## Deployment and verification

Deploy BE branch `feat/61-quote-route-snapshot` before FE. No database migration or new backend credentials are needed. Older BE responses without the route snapshot cannot complete new Custom Trip quotation verification in this FE version.

Checks are authored but not run for this change:

```bash
# FE: route parsing, selection changes, debouncing, cancellation and recovery
node --test tests/route-map.test.mjs tests/booking-route-ui.test.mjs tests/booking-calendar.test.mjs
# FE: complete regression suite, lint and production build
node --test tests/*.test.mjs && npm run lint && npm run build
# BE: service-area filtering, routing and quote evidence
npm test -- test/unit/geoapify.client.spec.ts test/unit/location-routing.service.spec.ts test/unit/bookings.service.spec.ts test/unit/booking-quote-lifecycle.spec.ts
npm run build && npm run lint && npm test && npm run test:e2e
```

Manual checks: empty Cebu state; one pin; pickup/drop-off; eight intermediate stops; changed/removed/unverified locations; overseas, Manila, Bohol and Negros searches; valid Cebu City, Mandaue, Lapu-Lapu and provincial Cebu locations; slow/stale responses; 429 responses; failed tiles with successful routing; quotation/review consistency; narrow mobile width; keyboard entry/exit, pin labels and zoom controls; immediate mouse/touch dragging; Lock map touch scrolling; resizing without snapping back; and preserved attribution. Showcase geometry is synthetic and labelled illustrative, not provider-derived driving evidence.

Additional guided-form checks (not run): 200% page zoom; long selected addresses without horizontal clipping; Change location focus; retained collapsed stop values; disclosure opening on validation errors; preview scrolling naturally with the page; larger-map Escape/Close and focus restoration; long-month dates; and explicit Philippine-time labels. Use the Guided route form section in `/component-showcase` for local examples without production location/routing requests.
