import { describe, expect, it } from 'vitest';
import { Formats } from './formats';
import outputFormatter from './outputFormatter';

describe('outputFormatter', () => {
  it('yaml format', () => {
    const input = `foo-bar.baz[0]=value1
foo-bar.baz[1]=value2
foo-bar.enabled=true
abcDef=value3
  `.split('\n');

    expect(outputFormatter(Formats.YAML, input)).toStrictEqual(
      `foo-bar:
  baz:
    - value1
    - value2
  enabled: true
abcDef: value3
`,
    );
  });

  it('k8s format', () => {
    const input = `foo-bar.baz[0]=value1
foo-bar.baz[1]=value2
foo-bar.enabled=true
abcDef=value3`.split('\n');

    expect(outputFormatter(Formats.KUBERNETES, input)).toStrictEqual(
      `- name: FOOBAR_BAZ_0_
  value: 'value1'
- name: FOOBAR_BAZ_1_
  value: 'value2'
- name: FOOBAR_ENABLED
  value: 'true'
- name: ABCDEF
  value: 'value3'
`,
    );
  });

  it('keeps the equal signs inside values', () => {
    const input = ['db.url=jdbc:mysql://db/app?useSSL=false&useUnicode=true', 'secret=c2VjcmV0a2V5MQ=='];

    expect(outputFormatter(Formats.SIMPLE, input)).toStrictEqual(
      'DB_URL=jdbc:mysql://db/app?useSSL=false&useUnicode=true\nSECRET=c2VjcmV0a2V5MQ==\n',
    );
    expect(outputFormatter(Formats.TERMINAL, input)).toStrictEqual(
      'DB_URL=jdbc:mysql://db/app?useSSL=false&useUnicode=true SECRET=c2VjcmV0a2V5MQ== ',
    );
    expect(outputFormatter(Formats.KUBERNETES, input)).toStrictEqual(
      `- name: DB_URL
  value: 'jdbc:mysql://db/app?useSSL=false&useUnicode=true'
- name: SECRET
  value: 'c2VjcmV0a2V5MQ=='
`,
    );
    expect(outputFormatter(Formats.PROPERTIES, input)).toStrictEqual(
      'db.url=jdbc:mysql://db/app?useSSL=false&useUnicode=true\nsecret=c2VjcmV0a2V5MQ==\n',
    );
    expect(outputFormatter(Formats.YAML, input)).toStrictEqual(
      `db:
  url: jdbc:mysql://db/app?useSSL=false&useUnicode=true
secret: c2VjcmV0a2V5MQ==
`,
    );
  });
});
