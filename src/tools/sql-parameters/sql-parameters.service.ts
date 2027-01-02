import { translate as t } from '@/plugins/i18n.plugin';
export function detectTypeAndEscape(val: string | null | undefined) {
  if (val === null || val === undefined || val.toLowerCase?.() === 'null') {
    return 'NULL';
  }
  // Only plain decimal numbers are written without quotes, with the digits that were typed.
  // Others, such as 007 or +14165550123, would lose characters as a number.
  const trimmed = val.trim();
  if (/^-?(?:(?:0|[1-9]\d*)(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed)) {
    return trimmed;
  }
  return `'${val.replace(/'/g, "''")}'`;
}

export function generateSQLFromTemplate(template: string, parameters: Array<{ key: string; value: string }>) {
  const paramMap = new Map();
  const indexedParams: Array<{ key: string; value: string }> = [];
  let keyIndex = 0;
  parameters.forEach(({ key, value }) => {
    if (key !== '' && !/^\d+$/.test(key)) {
      paramMap.set(key, detectTypeAndEscape(value));
    } else {
      const indexKey = (keyIndex++).toString();
      indexedParams.push({ key: indexKey, value });
    }
  });

  let error = null;
  let positionalIndex = 0;
  const positionalParams = indexedParams.filter((p) => /^\d+$/.test(p.key));

  // Replace everything in one pass, so that the inserted values are not searched for placeholders
  const sql = template.replace(/\\\?|::|[:@]\w+|\?/g, (match) => {
    // Unescape escaped question marks
    if (match === '\\?') {
      return '?';
    }

    // PostgreSQL cast, not a parameter
    if (match === '::') {
      return match;
    }

    // Replace positional parameters
    if (match === '?') {
      const param = positionalParams[positionalIndex++];
      if (!param) {
        error = t('tools.sql-parameters.texts.message-missing-positional', { index: positionalIndex - 1 });
        return match;
      }
      return detectTypeAndEscape(param.value);
    }

    // Replace named parameters
    const key = match.slice(1);
    if (!paramMap.has(key)) {
      error = t('tools.sql-parameters.texts.message-missing-named', { name: match });
      return match;
    }
    return paramMap.get(key);
  });

  return { sql: error ? '' : sql, error };
}
