import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { replaceSection } from './readme.mjs';
import { parseJokes, pickJoke } from './jokes.mjs';
import { fetchShipped, formatShipped, parseExclude } from './shipped.mjs';

// Return the README with the SHIPPED and JOKE sections refreshed.
// SHIPPED stays unchanged when shipped is null. JOKE stays unchanged when no joke exists.
export function updateReadme({ readme, jokesMd, shipped, date, user }) {
  let result = readme;
  // null means the fetch failed: keep the section. An empty array clears it.
  if (Array.isArray(shipped)) {
    const content = shipped.length > 0
      ? `## 🚀 Recently shipped\n\n${formatShipped(shipped, user)}`
      : '';
    result = replaceSection(result, 'SHIPPED', content);
  }
  const joke = pickJoke(parseJokes(jokesMd), date);
  if (joke !== null) {
    result = replaceSection(result, 'JOKE', joke);
  }
  return result;
}

async function main() {
  const user = process.env.GITHUB_REPOSITORY_OWNER || 'ebeyrer';
  const token = process.env.GITHUB_TOKEN;

  const readme = readFileSync('README.md', 'utf8');
  const jokesMd = readFileSync('jokes.md', 'utf8');

  const exclude = existsSync('shipped-exclude.txt')
    ? parseExclude(readFileSync('shipped-exclude.txt', 'utf8'))
    : [];

  let shipped = null;
  try {
    shipped = await fetchShipped({ user, token, exclude });
  } catch (error) {
    console.error(`Could not fetch shipped repos: ${error.message}`);
  }

  const updated = updateReadme({ readme, jokesMd, shipped, date: new Date(), user });
  if (updated !== readme) {
    writeFileSync('README.md', updated);
    console.log('README.md updated.');
  } else {
    console.log('README.md unchanged.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
