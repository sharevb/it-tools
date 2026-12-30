import { escapeHtml } from '@/utils/html';

function toRegExp(pattern: string, flags: string): RegExp | undefined {
  try {
    return new RegExp(pattern, flags);
  } catch {
    // the expression is still being typed
    return undefined;
  }
}

/**
 * Marks every match of a search expression. The search runs on the raw text, and each
 * piece is escaped afterwards, so that text holding HTML is shown instead of rendered.
 */
export function highlightMatches({ text, search, matchCase }: { text: string; search: string; matchCase: boolean }): {
  html: string;
  count: number;
} {
  const regex = search ? toRegExp(search, matchCase ? 'g' : 'gi') : undefined;
  if (!regex) {
    return { html: escapeHtml(text), count: 0 };
  }

  let html = '';
  let count = 0;
  let position = 0;
  for (const { 0: match, index } of text.matchAll(regex)) {
    html += escapeHtml(text.slice(position, index));
    html += `<span class="${match === search ? 'highlight' : 'outline'}">${escapeHtml(match)}</span>`;
    position = index + match.length;
    count++;
  }

  return { html: html + escapeHtml(text.slice(position)), count };
}

export function addLineBreaks({
  text,
  pattern,
  place,
  matchCase,
}: {
  text: string;
  pattern: string;
  place: string;
  matchCase: boolean;
}): string {
  const regex = pattern ? toRegExp(pattern, matchCase ? 'g' : 'gi') : undefined;
  if (!regex) {
    return text;
  }

  switch (place) {
    case 'before':
      return text.replace(regex, (match) => `\n${match}`);
    case 'after':
      return text.replace(regex, (match) => `${match}\n`);
    case 'place':
      return text.replace(regex, '\n');
    default:
      return text;
  }
}
