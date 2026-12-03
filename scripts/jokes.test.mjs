import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJokes, pickJoke } from './jokes.mjs';

test('parseJokes keeps only "- " lines', () => {
  assert.deepEqual(parseJokes('# Jokes\n\n- one\n-  two \ntext'), ['one', 'two']);
});
test('parseJokes drops empty jokes', () => {
  assert.deepEqual(parseJokes('- one\n- \n-   \n- two'), ['one', 'two']);
});
test('pickJoke is stable within one UTC day', () => {
  const j = ['a', 'b', 'c'];
  assert.equal(pickJoke(j, new Date('2026-12-03T00:00:01Z')),
               pickJoke(j, new Date('2026-12-03T23:59:59Z')));
});
test('pickJoke changes on the next day', () => {
  const j = ['a', 'b', 'c'];
  assert.notEqual(pickJoke(j, new Date('2026-12-03T12:00Z')),
                  pickJoke(j, new Date('2026-12-04T12:00Z')));
});
test('pickJoke returns null for no jokes', () => {
  assert.equal(pickJoke([], new Date()), null);
});
