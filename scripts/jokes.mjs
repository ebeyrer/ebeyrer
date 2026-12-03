const DAY_MS = 86_400_000;

// Return the text of each line that starts with "- ".
export function parseJokes(markdown) {
  return markdown
    .split('\n')
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2).trim())
    .filter((joke) => joke !== '');
}

// Return one joke per UTC day. Return null when the list is empty.
export function pickJoke(jokes, date) {
  if (jokes.length === 0) return null;
  const dayIndex = Math.floor(date.getTime() / DAY_MS);
  return jokes[dayIndex % jokes.length];
}
