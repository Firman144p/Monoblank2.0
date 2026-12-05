import assert from 'node:assert/strict';
import {
  calculateManualSplit,
  calculatePercentageSplit,
  clampAmount,
  clampPercentage,
  normalizePercentagesTo100,
} from '../src/utils/moneySplitter';

function runMoneySplitterTests() {
  // 1. Standard Rp 300.000 with 50/30/20 preset
  const std = calculatePercentageSplit(300_000, { dana: 50, livin: 30, seabank: 20 });
  assert.equal(std.isExact100, true);
  assert.equal(std.totalPercentage, 100);
  assert.deepEqual(std.amounts, { dana: 150_000, livin: 90_000, seabank: 60_000 });
  assert.equal(std.allocatedTotal, 300_000);
  assert.equal(std.remainingAmount, 0);

  // 2. Odd amount rounding using Largest Remainder when total % == 100
  const odd = calculatePercentageSplit(100_001, { dana: 33.3, livin: 33.3, seabank: 33.4 });
  assert.equal(odd.isExact100, true);
  assert.equal(odd.amounts.dana + odd.amounts.livin + odd.amounts.seabank, 100_001);
  assert.equal(odd.remainingAmount, 0);

  // 3. Non-100% custom allocation calculates remaining/excess accurately
  const under = calculatePercentageSplit(300_000, { dana: 40, livin: 30, seabank: 20 });
  assert.equal(under.isExact100, false);
  assert.equal(under.totalPercentage, 90);
  assert.deepEqual(under.amounts, { dana: 120_000, livin: 90_000, seabank: 60_000 });
  assert.equal(under.allocatedTotal, 270_000);
  assert.equal(under.remainingAmount, 30_000);

  // 4. Normalize percentages cleanly to 100%
  const normalized = normalizePercentagesTo100({ dana: 40, livin: 40, seabank: 0 });
  assert.equal(
    Math.round((normalized.dana + normalized.livin + normalized.seabank) * 10) / 10,
    100
  );
  assert.deepEqual(normalized, { dana: 50, livin: 50, seabank: 0 });

  // 5. Manual nominal mode computes implied percentages and remaining amount
  const manual = calculateManualSplit(300_000, {
    dana: 75_000,
    livin: 150_000,
    seabank: 75_000,
  });
  assert.equal(manual.allocatedTotal, 300_000);
  assert.equal(manual.remainingAmount, 0);
  assert.deepEqual(manual.impliedPercentages, { dana: 25, livin: 50, seabank: 25 });

  // 6. Clamping bad / negative / NaN inputs
  assert.equal(clampAmount(-100), 0);
  assert.equal(clampAmount(Number.NaN), 0);
  assert.equal(clampPercentage(150), 100);
  assert.equal(clampPercentage(-5), 0);

  console.log('[PASS] Money Splitter unit tests');
}

runMoneySplitterTests();
