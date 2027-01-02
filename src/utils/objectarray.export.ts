import yaml from 'yaml';
import convert from 'xml-js';
import { nestifyObject } from 'nestify-anything';

export type ExportFormat = 'json' | 'yaml' | 'sql' | 'csv' | 'tsv' | 'csv_semicolon' | 'markdown' | 'xml';

function escapeSQL(value: any) {
  return typeof value === 'string' ? `'${value.replace(/'/g, "''")}'` : value;
}

function escapeCSV(value: any) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function escapeMarkdown(value: any) {
  return String(value)
    .replace(/[\\|`]/g, '\\$&')
    .replace(/\r\n|\r|\n/g, '<br>');
}

// Rows can have different keys, or the same keys in another order: use every key as a column, in order of appearance
function toTable(data: any[]) {
  const headers = Array.from(new Set(data.flatMap((row) => Object.keys(row))));
  const rows = data.map((row) =>
    headers.map((header) => (Object.hasOwn(row, header) && row[header] !== undefined ? row[header] : '')),
  );
  return { headers, rows };
}

export function objectArrayToData(
  data: any[],
  format: ExportFormat,
  options: {
    nestify?: boolean;
    tableName?: string;
  } = {},
) {
  const dataPrepared = options.nestify ? data.map((obj) => nestifyObject(obj)) : data;
  if (dataPrepared.length === 0 && ['csv', 'tsv', 'csv_semicolon', 'markdown'].includes(format)) {
    return '';
  }
  switch (format) {
    case 'json':
      return JSON.stringify(dataPrepared, null, 2);
    case 'yaml':
      return yaml.stringify(dataPrepared);
    case 'sql':
      return dataPrepared
        .map((row) => {
          const keys = Object.keys(row)
            .map((k) => k?.replace(/\s/g, ''))
            .join(', ');
          const values = Object.values(row).map(escapeSQL).join(', ');
          return `INSERT INTO ${options.tableName ?? 'MyTable'} (${keys}) VALUES (${values});`;
        })
        .join('\n');
    case 'csv':
    case 'tsv':
    case 'csv_semicolon': {
      let sep = ',';
      if (format === 'tsv') {
        sep = '\t';
      } else if (format === 'csv_semicolon') {
        sep = ';';
      }
      const { headers, rows } = toTable(dataPrepared);
      return [headers, ...rows].map((row) => row.map(escapeCSV).join(sep)).join('\n');
    }
    case 'markdown': {
      const { headers, rows } = toTable(dataPrepared);
      return [headers.map(escapeMarkdown), headers.map(() => '---'), ...rows.map((row) => row.map(escapeMarkdown))]
        .map((row) => `| ${row.join(' | ')} |`)
        .join('\n');
    }
    case 'xml':
      return convert.js2xml({ root: dataPrepared }, { compact: true });
    default:
      return '';
  }
}
