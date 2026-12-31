import { describe, expect, it } from 'vitest';
import yaml from 'yaml';
import type { ExportFormat } from './objectarray.export';
import { objectArrayToData } from './objectarray.export';

describe('objectArrayToData', () => {
  const sampleData = [
    { id: 1, name: 'Alice', age: 25 },
    { id: 2, name: 'Bob', age: 30 },
  ];
  const sampleNestedData = [
    { id: 1, 'info.name': 'Alice', 'info.age': 25 },
    { id: 2, 'info.name': 'Bob', 'info.age': 30 },
  ];
  const tableName = 'users';

  it('should export JSON format correctly', () => {
    const result = objectArrayToData(sampleData, 'json', { tableName });
    expect(result).toBe(JSON.stringify(sampleData, null, 2));
  });

  it('should export YAML format correctly', () => {
    const result = objectArrayToData(sampleData, 'yaml', { tableName });
    expect(result).toBe(yaml.stringify(sampleData));
  });

  it('should export SQL format correctly', () => {
    const result = objectArrayToData(sampleData, 'sql', { tableName });
    expect(result).toBe(`INSERT INTO users (id, name, age) VALUES (1, 'Alice', 25);
INSERT INTO users (id, name, age) VALUES (2, 'Bob', 30);`);
  });

  it('should export XML format correctly', () => {
    const result = objectArrayToData(sampleData, 'xml', { tableName });
    expect(result).toBe(
      '<root><id>1</id><name>Alice</name><age>25</age></root><root><id>2</id><name>Bob</name><age>30</age></root>',
    );
  });

  it('should export CSV format correctly', () => {
    const result = objectArrayToData(sampleData, 'csv', { tableName });
    expect(result).toContain('"id","name","age"');
    expect(result).toContain('"1","Alice","25"');
    expect(result).toContain('"2","Bob","30"');
  });

  it('should export Markdown format correctly', () => {
    const result = objectArrayToData(sampleData, 'markdown', { tableName });
    expect(result).toContain('| id | name | age |');
    expect(result).toContain('| --- | --- | --- |');
    expect(result).toContain('| 1 | Alice | 25 |');
    expect(result).toContain('| 2 | Bob | 30 |');
  });

  it('should escape Markdown table cells', () => {
    const result = objectArrayToData([{ path: 'C:\\dir\\', note: 'a|`b`\nc' }], 'markdown');
    expect(result).toContain('| C:\\\\dir\\\\ | a\\|\\`b\\`<br>c |');
  });

  it('should export nested JSON format correctly', () => {
    const result = objectArrayToData(sampleNestedData, 'json', { tableName, nestify: true });
    expect(result).toBe(`[
  {
    \"id\": 1,
    \"info\": {
      \"name\": \"Alice\",
      \"age\": 25
    }
  },
  {
    \"id\": 2,
    \"info\": {
      \"name\": \"Bob\",
      \"age\": 30
    }
  }
]`);
  });

  it('should export nested YAML format correctly', () => {
    const result = objectArrayToData(sampleNestedData, 'yaml', { tableName, nestify: true });
    expect(result).toBe(`- id: 1
  info:
    name: Alice
    age: 25
- id: 2
  info:
    name: Bob
    age: 30
`);
  });

  it.each(['csv', 'tsv', 'csv_semicolon', 'markdown'] as const)(
    'should return empty string for empty data in %s',
    (format) => {
      expect(objectArrayToData([], format)).toBe('');
    },
  );

  describe('rows with different keys', () => {
    const mixedData = [
      { name: 'Ali', email: 'ali@x.com' },
      { name: 'Sara', phone: '555-0100' },
      { email: 'sam@x.com', name: 'Sam' },
    ];

    it.each([
      ['csv', ','],
      ['tsv', '\t'],
      ['csv_semicolon', ';'],
    ] as const)('should keep values under their own column in %s', (format, sep) => {
      expect(objectArrayToData(mixedData, format).split('\n')).toEqual([
        ['"name"', '"email"', '"phone"'].join(sep),
        ['"Ali"', '"ali@x.com"', '""'].join(sep),
        ['"Sara"', '""', '"555-0100"'].join(sep),
        ['"Sam"', '"sam@x.com"', '""'].join(sep),
      ]);
    });

    it('should keep values under their own column in markdown', () => {
      expect(objectArrayToData(mixedData, 'markdown').split('\n')).toEqual([
        '| name | email | phone |',
        '| --- | --- | --- |',
        '| Ali | ali@x.com |  |',
        '| Sara |  | 555-0100 |',
        '| Sam | sam@x.com |  |',
      ]);
    });

    it('should escape Markdown headers', () => {
      expect(objectArrayToData([{ a: 1 }, { 'b|c': 2 }], 'markdown')).toBe(
        '| a | b\\|c |\n| --- | --- |\n| 1 |  |\n|  | 2 |',
      );
    });

    it('should leave missing and undefined values empty but keep null and falsy values', () => {
      const data = [{ a: undefined, b: null, c: 0, d: false, e: '' }, {}];
      expect(objectArrayToData(data, 'csv')).toBe('"a","b","c","d","e"\n"","null","0","false",""\n"","","","",""');
    });

    it('should leave missing values empty when the key is also an inherited property', () => {
      expect(objectArrayToData([{ driver: 'Max', constructor: 'Red Bull' }, { driver: 'Lewis' }], 'csv')).toBe(
        '"driver","constructor"\n"Max","Red Bull"\n"Lewis",""',
      );
    });
  });

  it('should return empty string for unknown format', () => {
    const result = objectArrayToData(sampleData, 'unknown' as ExportFormat, { tableName });
    expect(result).toBe('');
  });
});
