import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function moduleUrl(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  const rewritten = outputText.replace(/from (["'])([^"']+)\1/g, (match, _quote, name) => imports[name] ? 'from ' + JSON.stringify(imports[name]) : match);
  return 'data:text/javascript;base64,' + Buffer.from(rewritten).toString('base64');
}
const policyUrl = await moduleUrl('../lib/bookings/advance-policy.ts');
const { parseAdvancePolicy, advanceNotice, manilaDateTime, formatAdvanceDeparture } = await import(policyUrl);
const routeMapUrl = await moduleUrl('../lib/bookings/route-map.ts');
const integrationUrl = await moduleUrl('../lib/bookings/integration.ts', { './advance-policy': policyUrl, './route-map': routeMapUrl });
const { buildTripRequest, tripRequest, TripRequestError } = await import(integrationUrl);
const { validateTripDetails } = await import(await moduleUrl('../lib/bookings/validation.ts', { './advance-policy': policyUrl, './integration': integrationUrl, './route-map': routeMapUrl }));
const scheduleUrl = await moduleUrl('../lib/bookings/schedule.ts');
const { validateBookingDetails } = await import(await moduleUrl('../lib/tour-packages/validation.ts', { '@/lib/bookings/advance-policy': policyUrl, '@/lib/bookings/schedule': scheduleUrl }));
const policy = { minimumAdvanceDays: 3, timezone: 'Asia/Manila', serverDate: '2026-12-03', earliestDepartureDate: '2026-12-06', version: 1, updatedAt: '2026-12-01T00:00:00Z' };
const vehicleTypes = [{ id: 'van', name: 'Van', maximumPassengerCapacity: 12 }];

test('customer-facing departure dates are readable and retain the Manila calendar day', () => {
  assert.match(formatAdvanceDeparture('2026-12-11'), /Fri.*Dec 11, 2026/);
  assert.match(formatAdvanceDeparture('2027-01-01'), /Fri.*Jan 1, 2027/);
});

test('requires a complete coherent server policy without a hardcoded fallback', () => {
  assert.deepEqual(parseAdvancePolicy(policy), policy);
  for (const value of [null, {}, { ...policy, minimumAdvanceDays: 0 }, { ...policy, minimumAdvanceDays: 1.5 }, { ...policy, earliestDepartureDate: '2026-12-05' }, { ...policy, serverDate: '2026-02-30' }, { ...policy, version: 0 }, { ...policy, timezone: 'UTC' }]) assert.equal(parseAdvancePolicy(value), null);
  assert.match(advanceNotice(policy), /3 calendar days.*2026-12-06.*Asia\/Manila/);
});

test('Custom Trip eligibility uses server policy despite a device clock far in the future', () => {
  const draft = { startDatetime: '2026-12-06T00:00', endDatetime: '2026-12-06T03:00', passengerCount: 1, vehicleTypeId: 'van' };
  assert.deepEqual(validateTripDetails(draft, vehicleTypes, Date.parse('2099-01-01'), policy), {});
  assert.match(validateTripDetails({ ...draft, startDatetime: '2026-12-05T23:59' }, vehicleTypes, 0, policy).startDatetime, /2026-12-06/);
});

test('Tour Package dates share the same earliest day without resetting other preferences', () => {
  const draft = { travelDate: '2026-12-06', preferredStartTime: '00:00', passengerCount: 2, vehicleTypeId: 'van', pickupLocation: 'Synthetic pickup', pickupPlace: { placeId: 'synthetic-pickup', formattedAddress: 'Synthetic pickup' }, specialRequests: 'Keep these notes' };
  assert.deepEqual(validateBookingDetails(draft, vehicleTypes, Date.parse('2099-01-01'), policy), {});
  assert.match(validateBookingDetails({ ...draft, travelDate: '2026-12-05' }, vehicleTypes, 0, policy).travelDate, /2026-12-06/);
  assert.equal(draft.specialRequests, 'Keep these notes');
});

test('package pickup requires a selected suggestion that still matches the field', () => {
  const draft = { travelDate: '2026-12-06', preferredStartTime: '08:00', passengerCount: 2, vehicleTypeId: 'van', pickupLocation: 'Synthetic pickup', pickupPlace: null, specialRequests: '' };
  assert.match(validateBookingDetails(draft, vehicleTypes, 0, policy).pickupLocation, /suggestions/);
  assert.match(validateBookingDetails({ ...draft, pickupPlace: { placeId: 'selected', formattedAddress: 'Old address' } }, vehicleTypes, 0, policy).pickupLocation, /suggestions/);
  assert.equal(validateBookingDetails({ ...draft, pickupPlace: { placeId: 'selected', formattedAddress: 'Synthetic pickup' } }, vehicleTypes, 0, policy).pickupLocation, undefined);
});

test('online date-time serialization is explicitly Manila time', () => {
  assert.equal(manilaDateTime('2026-12-06T00:00').toISOString(), '2026-12-05T16:00:00.000Z');
  const location = { location: { placeId: 'synthetic-place' }, searchText: 'Synthetic address' };
  const request = buildTripRequest({ startDatetime: '2026-12-06T00:00', endDatetime: '2026-12-06T03:00', vehicleTypeId: 'van', passengerCount: 1, pickup: location, dropoff: location, additionalStops: [], notes: '' }, true);
  assert.equal(request.startDatetime, '2026-12-05T16:00:00.000Z');
});

test('structured policy rejection survives the client request boundary', async t => {
  const previous = globalThis.fetch;
  t.after(() => { globalThis.fetch = previous; });
  globalThis.fetch = async () => Response.json({ code: 'BOOKING_ADVANCE_NOTICE_REQUIRED', message: 'Choose a later date.', policy }, { status: 400 });
  await assert.rejects(tripRequest('/api/bookings/quote'), error => error instanceof TripRequestError && error.status === 400 && error.body.policy.version === 1);
});
