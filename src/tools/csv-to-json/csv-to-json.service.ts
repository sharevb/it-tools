import detectCSV from 'detect-csv';

export { getHeaders, convertCsvToArray };

// Whitespace around a field, except line feeds and delimiters
const spaces = (delimiters: string) => `[^\\S\\n${delimiters}]*`;

// A field wrapped in quotes: it can contain delimiters, line breaks and escaped quotes ("" or \")
const quotedField = (delimiters: string) =>
  `${spaces(delimiters)}"[^"\\\\]*(?:(?:\\\\"|""|\\\\)[^"\\\\]*)*"${spaces(delimiters)}(?=[\\n${delimiters}]|$)`;

function detectDelimiter(csv: string): string {
  // detectCSV only reads the first line, so drop leading blank lines and the content of quoted fields
  const quotedFields = new RegExp(`(^|[\\n,;\\t|])${quotedField(',;\\t|')}`, 'g');
  return detectCSV(csv.replace(quotedFields, '$1""').replace(/^\s*\n/, ''))?.delimiter || ',';
}

function splitRows(csv: string, delimiter: string): string[][] {
  // Delimiters between two quotes are also kept in a field that is not wrapped: GET "/a,b" 200
  // This does not apply to inch marks (5" pipe) or to a quote that opens the next field
  const unquotedField = `(?:\\w"|"(?:[^"\\n${delimiter}]|[${delimiter}](?!${spaces(delimiter)}"))*"|[^\\n${delimiter}])*`;
  const fieldRegex = new RegExp(`(${quotedField(delimiter)}|${unquotedField})([\\n${delimiter}]|$)`, 'y');
  const rows: string[][] = [];
  let row: string[] = [];
  let separator: string;
  do {
    const [, field, end] = fieldRegex.exec(csv)!;
    row.push(field.trim());
    separator = end;
    if (separator !== delimiter) {
      rows.push(row);
      row = [];
    }
  } while (separator !== '');

  // Blank lines are not records
  return rows.filter((fields) => fields.length > 1 || fields[0] !== '');
}

function getHeaders(csv: string, delimiter: string): string[] {
  const [headers = []] = splitRows(csv, delimiter);
  return headers.map((header) => (isQuoted(header) ? unquote(header).replace(/\\"/g, '"') : header));
}

function isQuoted(value: string): boolean {
  return value.length > 1 && value.startsWith('"') && value.endsWith('"');
}

function unquote(value: string): string {
  return value.slice(1, -1).replace(/""/g, '"');
}

function deserializeValue(value: string, tryParseValues: boolean): unknown {
  if (value === 'null') {
    return null;
  }

  if (value === '' || typeof value === 'undefined') {
    return undefined;
  }

  const quoted = isQuoted(value);
  const unquotedValue = quoted ? unquote(value) : value;
  const valueAsString = unquotedValue.replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\"/g, '"');

  if (quoted) {
    return valueAsString;
  }

  if (!tryParseValues) {
    return valueAsString;
  }
  try {
    return JSON.parseBigNum(valueAsString);
  } catch (_) {
    return valueAsString;
  }
}

function convertCsvToArray(csv: string, tryParseValues: boolean = false): Record<string, unknown>[] {
  const delimiter = detectDelimiter(csv);
  const headers = getHeaders(csv, delimiter);

  return splitRows(csv, delimiter)
    .slice(1)
    .map((data) =>
      headers.reduce(
        (obj, header, index) => {
          obj[header] = deserializeValue(data[index], tryParseValues);
          return obj;
        },
        {} as Record<string, unknown>,
      ),
    );
}
