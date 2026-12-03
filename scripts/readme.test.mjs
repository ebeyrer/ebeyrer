import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replaceSection } from './readme.mjs';

const doc = 'a\n<!-- JOKE:START -->\nold\n<!-- JOKE:END -->\nb';

test('replaces only the text between markers', () => {
  assert.equal(replaceSection(doc, 'JOKE', 'new'),
    'a\n<!-- JOKE:START -->\nnew\n<!-- JOKE:END -->\nb');
});
test('is idempotent', () => {
  const once = replaceSection(doc, 'JOKE', 'new');
  assert.equal(replaceSection(once, 'JOKE', 'new'), once);
});
test('throws when a marker is missing', () => {
  assert.throws(() => replaceSection('a\n<!-- JOKE:START -->\nb', 'JOKE', 'x'));
});
test('throws when a marker is duplicated', () => {
  assert.throws(() => replaceSection(doc + doc, 'JOKE', 'x'));
});
test('throws when END is before START', () => {
  assert.throws(() => replaceSection('<!-- JOKE:END -->\n<!-- JOKE:START -->', 'JOKE', 'x'));
});
