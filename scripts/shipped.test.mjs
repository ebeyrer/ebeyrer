import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchShipped, formatShipped, cleanMessage, isMerge, parseExclude } from './shipped.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const repo = (name, extra = {}) => ({ name, fork: false, archived: false, ...extra });
const NOW = new Date('2026-12-03T12:00:00Z');
const commit = (message, date = '2026-12-01T10:20:30Z') => [
  { commit: { message, author: { date } } },
];

// Fake fetchFn: routes by URL and records every call.
function makeFetch({ repos, commits = {}, listStatus = 200 }) {
  const calls = [];
  const fetchFn = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.includes('/users/ebeyrer/repos')) return json(repos, listStatus);
    const m = url.match(/\/repos\/ebeyrer\/([^/]+)\/commits/);
    if (m) {
      const r = commits[m[1]];
      if (r instanceof Error) throw r;
      return r ?? json(commit(`msg ${m[1]}`));
    }
    return json({}, 404);
  };
  return { fetchFn, calls };
}

test('skips forks, archived repos and the profile repo', async () => {
  const { fetchFn, calls } = makeFetch({
    repos: [
      repo('ebeyrer'),
      repo('forked', { fork: true }),
      repo('old', { archived: true }),
      repo('demo'),
    ],
  });
  const items = await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn });
  assert.deepEqual(items.map((i) => i.repo), ['demo']);
  assert.equal(calls.filter((c) => c.url.includes('/commits')).length, 1);
});

test('skips a repo whose commits request returns 409', async () => {
  const { fetchFn } = makeFetch({
    repos: [repo('empty'), repo('demo')],
    commits: { empty: json({ message: 'Git Repository is empty.' }, 409) },
  });
  const items = await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn });
  assert.deepEqual(items.map((i) => i.repo), ['demo']);
});

test('skips a repo with no commits and a repo whose request rejects', async () => {
  const { fetchFn } = makeFetch({
    repos: [repo('none'), repo('boom'), repo('demo')],
    commits: { none: json([]), boom: new Error('network down') },
  });
  const items = await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn });
  assert.deepEqual(items.map((i) => i.repo), ['demo']);
});

test('stops at limit', async () => {
  const repos = Array.from({ length: 7 }, (_, i) => repo(`r${i}`));
  const { fetchFn } = makeFetch({ repos });
  const items = await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn, limit: 5 });
  assert.equal(items.length, 5);
});

test('cuts the date and cleans the message', async () => {
  const { fetchFn } = makeFetch({
    repos: [repo('demo')],
    commits: { demo: json(commit('fix <x>\n\nbody', '2026-12-01T23:59:59Z')) },
  });
  const items = await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn });
  assert.deepEqual(items, [{ repo: 'demo', message: 'fix &lt;x&gt;', date: '2026-12-01' }]);
});

test('throws when the repo list request fails', async () => {
  const { fetchFn } = makeFetch({ repos: [], listStatus: 500 });
  await assert.rejects(() => fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn }));
});

test('sends no Authorization header without a token', async () => {
  const { fetchFn, calls } = makeFetch({ repos: [repo('demo')] });
  await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn });
  assert.ok(calls.length >= 2);
  for (const c of calls) {
    assert.equal(c.options.headers.Authorization, undefined);
    assert.equal(c.options.headers.Accept, 'application/vnd.github+json');
  }
});

test('sends a Bearer token on every request when a token is given', async () => {
  const { fetchFn, calls } = makeFetch({ repos: [repo('demo')] });
  await fetchShipped({ user: 'ebeyrer', now: NOW, token: 'tok', fetchFn });
  for (const c of calls) assert.equal(c.options.headers.Authorization, 'Bearer tok');
});

test('cleanMessage keeps the first line and escapes angle brackets', () => {
  assert.equal(cleanMessage('fix <x>\n\nbody'), 'fix &lt;x&gt;');
});

test('cleanMessage cuts long messages', () => {
  const out = cleanMessage('a'.repeat(100));
  assert.equal(out.length, 73);
  assert.ok(out.endsWith('…'));
});

test('cleanMessage never splits an entity', () => {
  const out = cleanMessage(`${'a'.repeat(71)}<b`);
  assert.ok(out.endsWith('…'));
  assert.ok(!out.includes('&l…'));
  assert.ok(out.endsWith('&lt;…'));
});

test('cleanMessage escapes after the cut', () => {
  assert.equal(cleanMessage(`${'a'.repeat(70)}<b>`), `${'a'.repeat(70)}&lt;b…`);
});

test('skips commits older than maxAgeDays', async () => {
  const { fetchFn } = makeFetch({
    repos: [repo('stale'), repo('fresh'), repo('edge')],
    commits: {
      stale: json(commit('old', '2026-08-01T00:00:00Z')),
      fresh: json(commit('new', '2026-11-30T00:00:00Z')),
      edge: json(commit('edge', '2026-09-04T12:00:00Z')),
    },
  });
  const items = await fetchShipped({ user: 'ebeyrer', fetchFn, now: NOW });
  assert.deepEqual(items.map((i) => i.repo), ['fresh', 'edge']);
});

test('maxAgeDays option changes the cutoff', async () => {
  const { fetchFn } = makeFetch({
    repos: [repo('r')],
    commits: { r: json(commit('m', '2026-11-20T00:00:00Z')) },
  });
  const items = await fetchShipped({ user: 'ebeyrer', fetchFn, now: NOW, maxAgeDays: 7 });
  assert.deepEqual(items, []);
});

test('formatShipped formats one line per item', () => {
  const out = formatShipped(
    [{ repo: 'demo', message: 'feat: tabs', date: '2026-12-01' }],
    'ebeyrer',
  );
  assert.equal(out, '- **[demo](https://github.com/ebeyrer/demo)**: feat: tabs (2026-12-01)');
});

test('parseExclude ignores comments and blanks', () => {
  assert.deepEqual(parseExclude('# header\n\n  taskApp \n# note\nfirstFive\n'), ['taskApp', 'firstFive']);
});

test('skips excluded repos case-insensitively', async () => {
  const { fetchFn } = makeFetch({ repos: [repo('TaskApp'), repo('demo')] });
  const items = await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn, exclude: ['taskapp'] });
  assert.deepEqual(items.map((i) => i.repo), ['demo']);
});

test('skips the profile repo case-insensitively', async () => {
  const { fetchFn } = makeFetch({ repos: [repo('EBeyrer'), repo('demo')] });
  const items = await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn });
  assert.deepEqual(items.map((i) => i.repo), ['demo']);
});

test('isMerge finds the merge commits that GitHub and git write', () => {
  assert.ok(isMerge('Merge pull request #1 from ebeyrer/ci-diagnose'));
  assert.ok(isMerge("Merge branch 'main' into feat"));
  assert.ok(!isMerge('Merge the two lists in the planner'));
  assert.ok(!isMerge('feat: add tabs'));
  assert.ok(isMerge('chore: stop tracking the debug log'));
  assert.ok(isMerge('chore(deps): bump vite'));
});

test('uses the newest commit that is not a merge commit', async () => {
  const { fetchFn } = makeFetch({
    repos: [repo('demo'), repo('merges')],
    commits: {
      demo: json([
        { commit: { message: 'Merge pull request #2 from ebeyrer/x', author: { date: '2026-12-02T10:00:00Z' } } },
        { commit: { message: 'feat: real work', author: { date: '2026-12-01T10:00:00Z' } } },
      ]),
      merges: json([{ commit: { message: 'Merge branch main', author: { date: '2026-12-02T10:00:00Z' } } }]),
    },
  });
  const items = await fetchShipped({ user: 'ebeyrer', now: NOW, fetchFn });
  assert.deepEqual(items, [{ repo: 'demo', message: 'feat: real work', date: '2026-12-01' }]);
});
