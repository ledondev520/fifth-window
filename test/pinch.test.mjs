import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinch } from '../src/pinch.mjs';

test('reassigns flex champions through augmenting paths', () => {
  const result = pinch(['top', 'mid', 'support'], [
    { name: 'A', roles: ['top', 'mid'] },
    { name: 'B', roles: ['mid', 'support'] },
    { name: 'C', roles: ['top'] },
  ]);
  assert.deepEqual(result, {
    feasible: true, critical: ['A', 'B', 'C'],
    assignment: { top: 'C', mid: 'A', support: 'B' },
  });
});

test('identifies a shared bottleneck despite multiple choices per role', () => {
  const result = pinch(['top', 'mid', 'support'], [
    { name: 'Z', roles: ['top', 'mid'] },
    { name: 'A', roles: ['top', 'mid'] },
    { name: 'B', roles: ['support'] },
    { name: 'C', roles: ['support'] },
  ]);
  assert.equal(result.feasible, true);
  assert.deepEqual(result.critical, ['A', 'Z']);
});

test('returns no assignment or critical champions when impossible', () => {
  assert.deepEqual(pinch(['top', 'mid'], [{ name: 'A', roles: ['top', 'mid'] }]),
    { feasible: false, critical: [], assignment: {} });
});

test('empty roles are feasible without critical champions', () => {
  assert.deepEqual(pinch([], [{ name: 'A', roles: ['top'] }]),
    { feasible: true, critical: [], assignment: {} });
  assert.deepEqual(pinch([], []), { feasible: true, critical: [], assignment: {} });
});

test('surplus champions are not critical', () => {
  const result = pinch(['top'], [
    { name: 'A', roles: ['top'] }, { name: 'B', roles: ['top'] },
    { name: 'C', roles: ['mid'] },
  ]);
  assert.deepEqual(result, { feasible: true, critical: [], assignment: { top: 'A' } });
});

test('does not mutate inputs', () => {
  const roles = Object.freeze(['top', 'mid']);
  const pool = Object.freeze([
    Object.freeze({ name: 'A', roles: Object.freeze(['top', 'mid']) }),
    Object.freeze({ name: 'B', roles: Object.freeze(['top']) }),
  ]);
  assert.deepEqual(pinch(roles, pool), {
    feasible: true, critical: ['A', 'B'], assignment: { top: 'B', mid: 'A' },
  });
});