import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { replaceSection } from './readme.mjs';
import { fetchShipped, formatShipped, parseExclude } from './shipped.mjs';

export const SHIPPED_HEADING = '## Recent commits';

// Return the README with the SHIPPED section refreshed. It stays unchanged when shipped is null.
export function updateReadme({ readme, shipped, user }) {
  // null means the fetch failed: keep the section. An empty array clears it.
  if (!Array.isArray(shipped)) return readme;
  const content = shipped.length > 0 ? `${SHIPPED_HEADING}\n\n${formatShipped(shipped, user)}` : '';
  return replaceSection(readme, 'SHIPPED', content);
}

async function main() {
  const user = process.env.GITHUB_REPOSITORY_OWNER || 'ebeyrer';
  const token = process.env.GITHUB_TOKEN;

  const readme = readFileSync('README.md', 'utf8');

  const exclude = existsSync('shipped-exclude.txt')
    ? parseExclude(readFileSync('shipped-exclude.txt', 'utf8'))
    : [];

  let shipped = null;
  try {
    shipped = await fetchShipped({ user, token, exclude });
  } catch (error) {
    console.error(`Could not fetch shipped repos: ${error.message}`);
  }

  const updated = updateReadme({ readme, shipped, user });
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
