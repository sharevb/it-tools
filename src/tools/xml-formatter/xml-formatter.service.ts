import xmlFormat, { type XMLFormatterOptions } from 'xml-formatter';
import { isValidXML as isWellFormedXml } from '../xml-diff/xml-diff.parser';
import { withDefaultOnError } from '@/utils/defaults';

export { formatXml, isValidXML };

function cleanRawXml(rawXml: string): string {
  return rawXml.trim();
}

function formatXml(rawXml: string, options?: XMLFormatterOptions): string {
  // xml-formatter closes some missing tags by itself, even in its strict mode
  if (options?.strictMode && !isWellFormedXml(rawXml)) {
    return '';
  }

  return withDefaultOnError(() => xmlFormat(cleanRawXml(rawXml), options) ?? '', '');
}

function isValidXML(rawXml: string, options?: XMLFormatterOptions): boolean {
  const cleanedRawXml = cleanRawXml(rawXml);

  if (cleanedRawXml === '') {
    return true;
  }

  try {
    xmlFormat(cleanedRawXml, options);
    return !options?.strictMode || isWellFormedXml(cleanedRawXml);
  } catch (e) {
    return false;
  }
}
