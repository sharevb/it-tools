import parse from 'parse-duration';
import prettyMilliseconds from 'pretty-ms';
import { addMonths, formatISODuration, intervalToDuration } from 'date-fns';
import * as iso8601Duration from 'duration-fns';

interface ConvertedDuration {
  prettified: string;
  prettifiedVerbose: string;
  prettifiedColonNotation: string;
  prettifiedDaysColon: string;
  prettifiedHoursColon: string;
  iso8601Duration: string;
  milliseconds: number;
  seconds: number;
  minutes: number;
  hours: number;
  days: number;
  weeks: number;
  years: number;
}

interface DurationLine {
  rawLine: string;
  cleanedDuration: string;
  sign: number;
  durationMS: number | null;
  isValid: boolean;
}

export function computeDuration(
  s: string,
  from?: Date,
): {
  total: ConvertedDuration;
  errors: string[];
} {
  const lines: DurationLine[] = s
    .split('\n')
    .filter((l) => l && !/^\s*#/.test(l))
    .map((l) => {
      const isNeg = /^\s*-/.test(l);
      const cleanedDuration = l.replace(/^\s*[+-]\s*/, '').replace(/\s*#.*$/, ''); // NOSONAR
      const durationMS = convertDurationMS(cleanedDuration);
      return {
        rawLine: l,
        cleanedDuration,
        sign: isNeg ? -1 : 1,
        durationMS,
        isValid: durationMS !== null,
      };
    });

  const sumMS = lines
    .map((l) => ({ durationMS: l.durationMS || 0, sign: l.sign }))
    .reduce(
      (prev, curr) => ({
        durationMS: prev.durationMS + curr.durationMS * curr.sign,
        sign: 1,
      }),
      {
        sign: 1,
        durationMS: 0,
      },
    );

  return {
    total: prepareDurationResult(sumMS.durationMS + (from ? getCalendarAdjustment(lines, from) : 0)),
    errors: lines.filter((l) => !l.isValid).map((l) => l.rawLine),
  };
}

// Months and years are summed with their average length, but counted from a date they have an exact one
function getCalendarAdjustment(lines: DurationLine[], from: Date) {
  let months = 0;
  let averageMS = 0;
  lines.forEach((l) => {
    const whole = getWholeMonths(l.cleanedDuration);
    months += whole.months * l.sign;
    averageMS += whole.averageMS * l.sign;
  });
  return addMonths(from, months).getTime() - from.getTime() - averageMS;
}

function getWholeMonths(s: string) {
  try {
    const { years, months } = iso8601Duration.parse(s.trim());
    return { months: years * 12 + months, averageMS: iso8601Duration.toMilliseconds({ years, months }) };
  } catch (_) {
    // The part of the line in months and years is what it gains when these units count double
    const units = parse.unit;
    const once = parse(s) ?? 0;
    parse.unit = { ...units };
    ['year', 'yr', 'y', 'month', 'mo', 'mth'].forEach((name) => {
      parse.unit[name] = units[name] * 2;
    });
    const twice = parse(s) ?? 0;
    parse.unit = units;

    const months = Math.trunc(Number(((twice - once) / units.mo).toFixed(6)));
    return { months, averageMS: months * units.mo };
  }
}

function convertDurationMS(s: string): number | null {
  const hoursHandled = s.trim().replace(/^(?:(\d+)\.)?(\d+):(\d+)(?::(\d+)(?:\.(\d+))?)?$/g, (_, d, h, m, s, ms) => {
    const timeArr: string[] = [];
    const addPart = (part: string, unit: string) => {
      const num = Number.parseInt(part, 10);
      if (Number.isNaN(num)) {
        return;
      }

      timeArr.push(`${num}${unit}`);
    };
    addPart(d, 'd');
    addPart(h, 'h');
    addPart(m, 'm');
    addPart(s, 's');
    addPart(ms?.slice(0, 3).padEnd(3, '0'), 'ms');
    return timeArr.join(' ');
  });
  if (!hoursHandled) {
    return 0;
  }

  try {
    return iso8601Duration.toMilliseconds(iso8601Duration.parse(hoursHandled));
  } catch (_) {
    const result = parse(hoursHandled);
    if (typeof result === 'undefined') {
      return null;
    }
    return result;
  }
}
function prepareDurationResult(durationMS: number): ConvertedDuration {
  const dateFnsDuration = intervalToDuration({ start: 0, end: durationMS });
  dateFnsDuration.seconds = (dateFnsDuration.seconds || 0) + (durationMS % 1000) / 1000;
  return {
    prettified: prettyMilliseconds(durationMS, { formatSubMilliseconds: true }),
    prettifiedVerbose: prettyMilliseconds(durationMS, { verbose: true, formatSubMilliseconds: true }),
    prettifiedColonNotation: prettyMilliseconds(durationMS, { colonNotation: true, formatSubMilliseconds: true }),
    prettifiedDaysColon: hhmmss(durationMS, true),
    prettifiedHoursColon: hhmmss(durationMS, false),
    iso8601Duration: formatISODuration(dateFnsDuration),
    milliseconds: durationMS,
    seconds: durationMS / 1000,
    minutes: durationMS / (1000 * 60),
    hours: durationMS / (1000 * 3600),
    days: durationMS / (1000 * 86400),
    weeks: durationMS / (1000 * 86400 * 7),
    years: durationMS / (1000 * 86400 * 365),
  };
}

function hhmmss(milliseconds: number, days: boolean) {
  const padNumber = (n: number) => n.toString().padStart(2, '0');
  const absMilliseconds = Math.round(Math.abs(milliseconds));
  const ms = absMilliseconds % 1000;
  const seconds = absMilliseconds / 1000;
  let h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor((seconds % 3600) % 60);
  let d = 0;
  if (days) {
    d = Math.floor(h / 24);
    h = h % 24;
  }
  const formatted_d = d > 0 ? `${d}d ` : '';
  const formatted_ms = ms > 0 ? `.${ms.toString().padStart(3, '0')}` : '';
  const formatted_sign = milliseconds < 0 && absMilliseconds > 0 ? '-' : '';
  return `${formatted_sign}${formatted_d}${padNumber(h)}:${padNumber(m)}:${padNumber(s)}${formatted_ms}`;
}
