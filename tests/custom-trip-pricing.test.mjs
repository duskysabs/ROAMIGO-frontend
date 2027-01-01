import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
async function compile(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return data(outputText.replace(/from (["'])([^"']+)\1/g, (match, _quote, name) => imports[name] ? 'from ' + JSON.stringify(imports[name]) : match));
}
const policy = await compile('../lib/bookings/advance-policy.ts');
const mapUrl = await compile('../lib/bookings/route-map.ts');
const integrationUrl = await compile('../lib/bookings/integration.ts', { './advance-policy': policy, './route-map': mapUrl });
const { parseTripPricingBreakdown, isTripQuote, buildTripRequest } = await import(integrationUrl);
const typesUrl = await compile('../lib/bookings/types.ts');
const { saveLoginDraft, takeLoginDraft } = await import(await compile('../lib/bookings/draft-storage.ts', { './types': typesUrl, './integration': integrationUrl }));
const { validateTripRoute } = await import(await compile('../lib/bookings/validation.ts', { './integration': integrationUrl, './route-map': mapUrl, './advance-policy': policy }));
const breakdown = { modelVersion: 'custom-trip-tariff-v1', vehicleTypeId: 'van', basePrice: '2500.00', minimumFare: '2500.00', includedDistanceKm: '40.00', includedMinutes: 240, ratePerKm: '25.00', ratePerHour: '200.00', distanceKm: '100.00', reservedMinutes: 480, excessDistanceKm: '60.00', excessMinutes: 240, distanceCharge: '1500.00', timeCharge: '800.00', minimumFareAdjustment: '0.00', total: '4800.00' };

test('accepts a consistent server breakdown and rejects invalid evidence', () => {
  assert.deepEqual(parseTripPricingBreakdown(breakdown), breakdown);
  for (const changed of [{ total: '1.00' }, { reservedMinutes: 1500 }, { ratePerKm: '-1.00' }, { minimumFare: '0.00' }, { excessDistanceKm: '61.00' }, { excessMinutes: 1 }, { minimumFareAdjustment: '10.00' }, { total: 'NaN' }, { modelVersion: 'unknown' }]) assert.equal(parseTripPricingBreakdown({ ...breakdown, ...changed }), null);
});

test('the accepted quote amount and distance must match its displayed breakdown', () => {
  const quote = { quoteId: 'quote', currency: 'PHP', totalDistanceKm: '100.00', estimatedDurationMinutes: 180, finalQuotedPrice: '4800.00', expiresAt: '2099-12-31T00:00:00Z', pricingBreakdown: breakdown };
  assert.equal(isTripQuote(quote), true);
  assert.equal(isTripQuote({ ...quote, finalQuotedPrice: '4801.00' }), false);
  assert.equal(isTripQuote({ ...quote, totalDistanceKm: '101.00' }), false);
  assert.equal(isTripQuote({ ...quote, pricingBreakdown: undefined }), true);
});

test('custom stop durations are ignored while ordered route IDs and activity notes are preserved', () => {
  const stop = (id, minutes) => ({ location: { placeId: id }, plannedStopMinutes: minutes, activity: id === 'attraction' ? 'Lunch' : '' });
  const request = buildTripRequest({ vehicleTypeId: 'van', startDatetime: '2099-12-10T08:00', endDatetime: '2099-12-10T16:00', passengerCount: 4, pickup: stop('pickup', null), additionalStops: [stop('attraction', 90)], dropoff: stop('dropoff', null), notes: '' }, true);
  assert.deepEqual(request.routeStopMinutes, [0, 0, 0]);
  assert.deepEqual(request.routePlaceIds, ['pickup', 'attraction', 'dropoff']);
  assert.equal(request.notes, 'Stop 1: Lunch');
  assert.equal('finalQuotedPrice' in request, false);
  assert.equal('ratePerKm' in request, false);
});

const selected = (id, minutes) => ({ id, searchText: `Example ${id}`, location: { placeId: id, locationName: `Example ${id}`, formattedAddress: `Example ${id}, Cebu City, Philippines`, latitude: 10.3, longitude: 123.9, serviceArea: 'CEBU_PH' }, activity: 'Sightseeing', plannedStopMinutes: minutes });
const legacyDraft = minutes => ({ startDatetime: '2099-12-10T08:00', endDatetime: '2099-12-10T16:00', vehicleTypeId: 'van', passengerCount: 4, pickup: selected('pickup', null), additionalStops: [selected('attraction', minutes)], dropoff: selected('dropoff', null), notes: 'Keep these notes' });

test('hidden legacy durations cannot block route validation or change a custom quotation request', () => {
  for (const minutes of [90, -1, 1500, NaN, undefined, null]) {
    const draft = legacyDraft(minutes);
    assert.deepEqual(validateTripRoute(draft), {});
    const request = buildTripRequest(draft, true);
    assert.deepEqual(request.routeStopMinutes, [0, 0, 0]);
    assert.equal(request.notes, 'Keep these notes\nStop 1: Sightseeing');
    assert.equal(request.startDatetime, '2099-12-10T00:00:00.000Z');
    assert.equal(request.endDatetime, '2099-12-10T08:00:00.000Z');
  }
  const draft = legacyDraft(90);
  draft.additionalStops[0].activity = 'x'.repeat(256);
  assert.equal(validateTripRoute(draft)['attraction-activity'], 'Use 255 characters or fewer.');
});

test('login draft recovery clears obsolete stop durations without discarding the route or activities', t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { setItem: (key, value) => values.set(key, value), getItem: key => values.get(key) ?? null, removeItem: key => values.delete(key) } });
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor); else delete globalThis.sessionStorage; });
  const draft = legacyDraft(90);
  assert.equal(saveLoginDraft(draft), true);
  const restored = takeLoginDraft();
  assert.ok(restored);
  assert.equal(restored.notes, draft.notes);
  assert.equal(restored.startDatetime, draft.startDatetime);
  assert.equal(restored.endDatetime, draft.endDatetime);
  assert.equal(restored.additionalStops[0].activity, 'Sightseeing');
  assert.equal(restored.additionalStops[0].location.placeId, 'attraction');
  assert.equal(restored.additionalStops[0].plannedStopMinutes, null);
  assert.equal(restored.pickup.plannedStopMinutes, null);
  assert.equal(restored.dropoff.plannedStopMinutes, null);
  assert.equal(takeLoginDraft(), null);
});
