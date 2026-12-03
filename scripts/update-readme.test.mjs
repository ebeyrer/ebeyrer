import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateReadme } from './update-readme.mjs';

const README = [
  '# Hi',
  '<!-- SHIPPED:START -->',
  '## 🚀 Recently shipped',
  '',
  'old shipped',
  '<!-- SHIPPED:END -->',
  '<!-- JOKE:START -->',
  'old joke',
  '<!-- JOKE:END -->',
].join('\n');
const JOKES = '# Jokes\n\n- Why did the test pass? Magic.\n';
const DATE = new Date('2026-12-03T12:00:00Z');
const SHIPPED = [{ repo: 'demo', message: 'feat: demo', date: '2026-12-01' }];

test('keeps SHIPPED when shipped is null', () => {
  const out = updateReadme({ readme: README, jokesMd: JOKES, shipped: null, date: DATE, user: 'ebeyrer' });
  assert.ok(out.includes('old shipped'));
  assert.ok(out.includes('Recently shipped'));
  assert.ok(out.includes('Magic.'));
});

test('empties SHIPPED when shipped is an empty array', () => {
  const out = updateReadme({ readme: README, jokesMd: JOKES, shipped: [], date: DATE, user: 'ebeyrer' });
  assert.ok(!out.includes('old shipped'));
  assert.ok(!out.includes('Recently shipped'));
  assert.ok(out.includes('<!-- SHIPPED:START -->\n\n<!-- SHIPPED:END -->'));
});

test('includes the heading when shipped has items', () => {
  const out = updateReadme({ readme: README, jokesMd: JOKES, shipped: SHIPPED, date: DATE, user: 'ebeyrer' });
  assert.ok(out.includes('<!-- SHIPPED:START -->\n## 🚀 Recently shipped\n\n- **[demo]'));
});

test('keeps JOKE when jokes.md has no jokes', () => {
  const out = updateReadme({ readme: README, jokesMd: '# Jokes\n', shipped: SHIPPED, date: DATE, user: 'ebeyrer' });
  assert.ok(out.includes('old joke'));
  assert.ok(out.includes('https://github.com/ebeyrer/demo'));
});

test('fills both sections', () => {
  const out = updateReadme({ readme: README, jokesMd: JOKES, shipped: SHIPPED, date: DATE, user: 'ebeyrer' });
  assert.ok(out.includes('Why did the test pass? Magic.'));
  assert.ok(out.includes('[demo](https://github.com/ebeyrer/demo)'));
  assert.ok(!out.includes('old shipped'));
  assert.ok(!out.includes('old joke'));
});

test('throws when README has no markers', () => {
  assert.throws(
    () => updateReadme({ readme: '# Hi', jokesMd: JOKES, shipped: SHIPPED, date: DATE, user: 'ebeyrer' }),
    /Marker missing/,
  );
});
