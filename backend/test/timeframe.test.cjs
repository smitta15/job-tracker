const test = require("node:test");
const assert = require("node:assert/strict");
const { getTimeframeCutoff, isJobTimeframe } = require("../dist/utils/jobTimeframe");

test("validates supported job timeframe values", () => {
  assert.equal(isJobTimeframe("today"), true);
  assert.equal(isJobTimeframe("3d"), true);
  assert.equal(isJobTimeframe("7d"), true);
  assert.equal(isJobTimeframe("14d"), true);
  assert.equal(isJobTimeframe("30d"), true);
  assert.equal(isJobTimeframe("all"), false);
  assert.equal(isJobTimeframe(""), false);
});

test("computes accurate cutoff timestamps for today and past 7 days", () => {
  const now = new Date("2026-12-13T12:00:00.000Z");
  assert.equal(getTimeframeCutoff("today", now).toISOString(), "2026-12-12T12:00:00.000Z");
  assert.equal(getTimeframeCutoff("7d", now).toISOString(), "2026-12-06T12:00:00.000Z");
  assert.equal(getTimeframeCutoff("30d", now).toISOString(), "2026-11-13T12:00:00.000Z");
});
