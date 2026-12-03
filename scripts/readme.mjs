// Replace the text between the START and END markers of one README section.
export function replaceSection(readme, name, content) {
  const start = `<!-- ${name}:START -->`;
  const end = `<!-- ${name}:END -->`;

  const startIndex = readme.indexOf(start);
  const endIndex = readme.indexOf(end);
  if (startIndex === -1 || endIndex === -1) {
    throw new Error(`Marker missing for section ${name}`);
  }
  if (readme.lastIndexOf(start) !== startIndex || readme.lastIndexOf(end) !== endIndex) {
    throw new Error(`Marker duplicated for section ${name}`);
  }
  if (endIndex < startIndex) {
    throw new Error(`END marker before START marker for section ${name}`);
  }

  return readme.slice(0, startIndex)
    + `${start}\n${content}\n${end}`
    + readme.slice(endIndex + end.length);
}
