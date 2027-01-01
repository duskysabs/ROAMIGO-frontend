import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const moduleUrl = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
async function sourceUrl(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  return moduleUrl(outputText.replace(/from (["'])([^"']+)\1/g, (match, quote, name) => imports[name] ? "from " + JSON.stringify(imports[name]) : match));
}
const config = await sourceUrl("../lib/admin/config.ts");
const { paymentPolicyDraft, paymentPolicyChange, paymentDeadlineSummary, paymentLateSummary } = await import(await sourceUrl("../lib/admin/payment-policy.ts", { "./config": config }));
const id = "11111111-1111-4111-8111-111111111111";
const active = { id, daysBefore: 1, cutoffMinute: null, lateBookingMode: "REVIEW", graceMinutes: 0, isActive: true, createdAt: "2026-12-01T00:00:00Z" };

test("departure-relative policies omit hidden time and grace values", () => {
  const draft = { ...paymentPolicyDraft(active), cutoff: "invalid", graceMinutes: "invalid" };
  assert.deepEqual(paymentPolicyChange(draft, id), { daysBefore: 1, cutoffMinute: null, lateBookingMode: "REVIEW", graceMinutes: 0, expectedActiveId: id });
});

test("fixed deadlines and grace periods require valid visible values", () => {
  const draft = { ...paymentPolicyDraft(active), timing: "FIXED", cutoff: "09:30", lateBookingMode: "GRACE", graceMinutes: "45" };
  const change = paymentPolicyChange(draft, id);
  assert.equal(change.cutoffMinute, 570);
  assert.equal(change.graceMinutes, 45);
  for (const invalid of [{ cutoff: "" }, { cutoff: "24:00" }, { cutoff: "09:60" }, { graceMinutes: "" }, { graceMinutes: "0" }, { graceMinutes: "10081" }, { daysBefore: "" }, { daysBefore: "1.5" }]) assert.equal(paymentPolicyChange({ ...draft, ...invalid }, id), null);
});

test("same-day fixed deadlines are allowed while departure-relative zero days are rejected", () => {
  const draft = { ...paymentPolicyDraft(active), daysBefore: "0" };
  assert.equal(paymentPolicyChange(draft, id), null);
  assert.equal(paymentPolicyChange({ ...draft, timing: "FIXED", cutoff: "00:00" }, id).cutoffMinute, 0);
});

test("cancel defaults restore all active settings including fixed and grace modes", () => {
  assert.deepEqual(paymentPolicyDraft({ ...active, cutoffMinute: 570, lateBookingMode: "GRACE", graceMinutes: 45 }), { daysBefore: "1", timing: "FIXED", cutoff: "09:30", lateBookingMode: "GRACE", graceMinutes: "45" });
});

test("summaries describe singular days, same-day deadlines and after-cutoff handling", () => {
  assert.match(paymentDeadlineSummary(active), /1 calendar day before departure/);
  assert.match(paymentDeadlineSummary({ ...active, daysBefore: 0, cutoffMinute: 570 }), /on the day of departure, at 09:30/);
  assert.match(paymentLateSummary(active), /Payment and allocation remain blocked/);
  assert.match(paymentLateSummary({ lateBookingMode: "REJECT", graceMinutes: 0 }), /rejected/);
  assert.match(paymentLateSummary({ lateBookingMode: "GRACE", graceMinutes: 1 }), /1 minute to pay/);
});
