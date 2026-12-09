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
const { parseTripPricingBreakdown, isTripQuote, buildTripRequest } = await import(await compile('../lib/bookings/integration.ts', { './advance-policy': policy, './route-map': mapUrl }));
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

test('planned stops are sent as ordered durations without client pricing fields', () => {
  const stop = (id, minutes) => ({ location: { placeId: id }, plannedStopMinutes: minutes, activity: '' });
  const request = buildTripRequest({ vehicleTypeId: 'van', startDatetime: '2099-12-10T08:00', endDatetime: '2099-12-10T16:00', passengerCount: 4, pickup: stop('pickup', null), additionalStops: [stop('attraction', 90)], dropoff: stop('dropoff', null), notes: '' }, true);
  assert.deepEqual(request.routeStopMinutes, [0, 90, 0]);
  assert.equal('finalQuotedPrice' in request, false);
  assert.equal('ratePerKm' in request, false);
});
