/** Split a "name=value" line at the first separator, the value may contain the separator again (URLs, base64...) */
function splitPair(line: string, separator = /=/): [name: string, value?: string] {
  const match = separator.exec(line);
  if (!match) {
    return [line];
  }
  return [line.slice(0, match.index), line.slice(match.index + match[0].length)];
}

export default splitPair;
