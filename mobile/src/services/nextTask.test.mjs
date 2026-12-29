import assert from 'node:assert/strict';
import test from 'node:test';
import { nextTask } from './nextTask.ts';

const now = new Date('2026-12-30T12:00:00Z');
const task = (id, dueAt, status = 'PENDING') => ({ id, dueAt, status });

test('the soonest open task still ahead is next, whatever the order of the list', () => {
  const tasks = [
    task('late', '2026-12-29T12:00:00Z'),
    task('evening', '2026-12-30T18:00:00Z'),
    task('done', '2026-12-30T13:00:00Z', 'COMPLETED'),
    task('soon', '2026-12-30T14:00:00Z'),
  ];
  assert.equal(nextTask(tasks, now).id, 'soon');
});

test('with nothing ahead, the first open task is next', () => {
  assert.equal(nextTask([task('late', '2026-12-29T12:00:00Z'), task('any time', null)], now).id, 'late');
  assert.equal(nextTask([task('done', null, 'COMPLETED')], now), undefined);
});
