interface RegExpGroupIndices {
  [name: string]: [number, number];
}
interface RegExpIndices extends Array<[number, number]> {
  groups: RegExpGroupIndices;
}
interface RegExpExecArrayWithIndices extends RegExpExecArray {
  indices: RegExpIndices;
}
interface GroupCapture {
  name: string;
  value: string;
  start: number;
  end: number;
}

function advanceStringIndex(text: string, index: number, unicode: boolean) {
  if (!unicode || index + 1 >= text.length) {
    return index + 1;
  }

  const firstCodeUnit = text.charCodeAt(index);
  const secondCodeUnit = text.charCodeAt(index + 1);
  return firstCodeUnit >= 0xd800 && firstCodeUnit <= 0xdbff && secondCodeUnit >= 0xdc00 && secondCodeUnit <= 0xdfff
    ? index + 2
    : index + 1;
}

export function matchRegex(
  regex: string,
  text: string,
  flags: string,
  keepEmptyMatches: boolean = true,
): Array<{ index: number; value: string; captures: Array<GroupCapture>; groups: Array<GroupCapture> }> {
  const re = new RegExp(regex, flags);
  const results = [];
  let match = re.exec(text) as RegExpExecArrayWithIndices;
  while (match !== null) {
    const indices = match.indices;
    const captures: Array<GroupCapture> = [];
    Object.entries(match).forEach(([captureName, captureValue]) => {
      if (captureName !== '0' && captureName.match(/\d+/)) {
        const captureIndices = indices[Number(captureName)] || [-1, -1];
        captures.push({
          name: captureName,
          value: captureValue,
          start: captureIndices[0],
          end: captureIndices[1],
        });
      }
    });
    const groups: Array<GroupCapture> = [];
    Object.entries(match.groups || {}).forEach(([groupName, groupValue]) => {
      const groupIndices = indices.groups[groupName] || [-1, -1];
      groups.push({
        name: groupName,
        value: groupValue,
        start: groupIndices[0],
        end: groupIndices[1],
      });
    });
    results.push({
      index: match.index,
      value: match[0],
      captures,
      groups,
    });

    if (!re.global) {
      break;
    }
    if (match[0] === '') {
      re.lastIndex = advanceStringIndex(text, re.lastIndex, flags.includes('u') || flags.includes('v'));
    }
    match = re.exec(text) as RegExpExecArrayWithIndices;
  }
  return results.filter((m) => keepEmptyMatches || m.value !== '');
}
