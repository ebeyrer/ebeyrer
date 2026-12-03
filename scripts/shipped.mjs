const API = 'https://api.github.com';
const MAX_LENGTH = 72;
const DAY_MS = 86_400_000;

export function cleanMessage(message) {
  const line = String(message).split('\n')[0].trim();
  const cut = line.length > MAX_LENGTH ? `${line.slice(0, MAX_LENGTH)}…` : line;
  return cut.replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function parseExclude(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

export async function fetchShipped({ user, token, fetchFn = fetch, limit = 5, exclude = [], maxAgeDays = 90, now = new Date() }) {
  const hidden = new Set(exclude.map((name) => name.toLowerCase()));
  const options = {
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };

  const listRes = await fetchFn(
    `${API}/users/${user}/repos?type=owner&sort=pushed&per_page=20`,
    options,
  );
  if (!listRes.ok) {
    throw new Error(`GitHub repo list request failed: ${listRes.status}`);
  }
  const repos = await listRes.json();

  const items = [];
  for (const repo of repos) {
    if (items.length >= limit) break;
    const name = repo.name.toLowerCase();
    if (repo.fork || repo.archived || name === user.toLowerCase() || hidden.has(name)) continue;
    try {
      const res = await fetchFn(
        `${API}/repos/${user}/${repo.name}/commits?per_page=1`,
        options,
      );
      if (!res.ok) continue;
      const commits = await res.json();
      if (!Array.isArray(commits) || commits.length === 0) continue;
      const { message, author } = commits[0].commit;
      if (now.getTime() - new Date(author.date).getTime() > maxAgeDays * DAY_MS) continue;
      items.push({
        repo: repo.name,
        message: cleanMessage(message),
        date: author.date.slice(0, 10),
      });
    } catch {
      // Skip a repo when its request fails.
    }
  }
  return items;
}

export function formatShipped(items, user) {
  return items
    .map((i) => `- **[${i.repo}](https://github.com/${user}/${i.repo})** — ${i.message} · ${i.date}`)
    .join('\n');
}
