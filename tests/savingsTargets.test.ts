import assert from 'node:assert/strict';
import {
  addAccountDeposit,
  applySplitToMonthSavings,
  calculateAccountSavingsProgress,
  calculateOverallSavingsSummary,
  DEFAULT_SAVINGS_STATE,
  getMonthSavedAmounts,
  setAccountSavedAmount,
  updateAccountTarget,
} from '../src/utils/savingsTargets';

// 1. Account progress math
{
  const unset = calculateAccountSavingsProgress(100_000, 0);
  assert.equal(unset.status, 'unset');
  assert.equal(unset.percentage, 0);

  const partial = calculateAccountSavingsProgress(400_000, 1_000_000);
  assert.equal(partial.status, 'in_progress');
  assert.equal(partial.percentage, 40);
  assert.equal(partial.remaining, 600_000);

  const nearGoal = calculateAccountSavingsProgress(850_000, 1_000_000);
  assert.equal(nearGoal.status, 'near_goal');
  assert.equal(nearGoal.percentage, 85);

  const achieved = calculateAccountSavingsProgress(1_250_000, 1_000_000);
  assert.equal(achieved.status, 'achieved');
  assert.equal(achieved.percentage, 125);
  assert.equal(achieved.cappedPercentage, 100);
  assert.equal(achieved.remaining, 0);
  assert.equal(achieved.surplus, 250_000);
}

// 2. Mutations: update target, deposit, set, and apply Money Splitter split
{
  const month = '2026-12';
  let state = DEFAULT_SAVINGS_STATE;

  state = updateAccountTarget(state, 'dana', 600_000);
  assert.equal(state.targets.dana, 600_000);

  state = addAccountDeposit(state, month, 'dana', 150_000);
  state = applySplitToMonthSavings(state, month, {
    dana: 150_000,
    livin: 90_000,
    seabank: 60_000,
  });

  const saved = getMonthSavedAmounts(state, month);
  assert.deepEqual(saved, {
    dana: 300_000,
    livin: 90_000,
    seabank: 60_000,
  });

  const overall = calculateOverallSavingsSummary(state.targets, saved);
  // targets: 600k + 1000k + 1500k = 3,100,000; saved: 450,000
  assert.equal(overall.totalTarget, 3_100_000);
  assert.equal(overall.totalSaved, 450_000);
  assert.equal(overall.activeTargetCount, 3);
  assert.equal(overall.achievedCount, 0);

  state = setAccountSavedAmount(state, month, 'dana', 600_000);
  const updatedOverall = calculateOverallSavingsSummary(
    state.targets,
    getMonthSavedAmounts(state, month)
  );
  assert.equal(updatedOverall.achievedCount, 1);
}

console.log('[PASS] Savings Targets unit tests');
