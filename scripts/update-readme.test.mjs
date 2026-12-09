import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHIPPED_HEADING, updateReadme } from './update-readme.mjs';

const README = ['# Hi', '<!-- SHIPPED:START -->', '## Recent commits', '', 'old shipped', '<!-- SHIPPED:END -->'].join('\n');
const SHIPPED = [{ repo: 'demo', message: 'feat: demo', date: '2026-12-01' }];

test('keeps SHIPPED when shipped is null', () => {
  assert.equal(updateReadme({ readme: README, shipped: null, user: 'ebeyrer' }), README);
});

test('empties SHIPPED when shipped is an empty array', () => {
  const out = updateReadme({ readme: README, shipped: [], user: 'ebeyrer' });
  assert.ok(!out.includes('old shipped'));
  assert.ok(out.includes('<!-- SHIPPED:START -->\n\n<!-- SHIPPED:END -->'));
});

test('fills SHIPPED with the heading and the items', () => {
  const out = updateReadme({ readme: README, shipped: SHIPPED, user: 'ebeyrer' });
  assert.ok(out.includes(`<!-- SHIPPED:START -->\n${SHIPPED_HEADING}\n\n- **[demo](https://github.com/ebeyrer/demo)**`));
  assert.ok(!out.includes('old shipped'));
});

test('throws when README has no markers', () => {
  assert.throws(() => updateReadme({ readme: '# Hi', shipped: SHIPPED, user: 'ebeyrer' }), /Marker missing/);
});

test('the real README has the SHIPPED markers and no emoji', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.doesNotThrow(() => updateReadme({ readme, shipped: [], user: 'ebeyrer' }));
  assert.doesNotMatch(readme, /\p{Extended_Pictographic}/u);
});
