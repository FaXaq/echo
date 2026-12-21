import dayjs from "dayjs";

const MONTHS = [
  ["janvier", "january"],
  ["fevrier", "february"],
  ["mars", "march"],
  ["avril", "april"],
  ["mai", "may"],
  ["juin", "june"],
  ["juillet", "july"],
  ["aout", "august"],
  ["septembre", "september"],
  ["octobre", "october"],
  ["novembre", "november"],
  ["decembre", "december"],
];

const DAY_OFFSETS: Record<string, number> = {
  "aujourd'hui": 0,
  today: 0,
  demain: 1,
  tomorrow: 1,
  hier: -1,
  yesterday: -1,
};

// Wide enough to always reach a leap year for 29 February.
const YEARS_AROUND_NOW = [0, -1, 1, -2, 2, -3, 3, -4, 4];

const DATE_FORMATS = [
  /^(?<year>\d{4})-(?<month>\d{1,2})-(?<day>\d{1,2})$/,
  /^(?<day>\d{1,2})\/(?<month>\d{1,2})(?:\/(?<year>\d{4}))?$/,
  /^(?<day>\d{1,2})(?:er)? (?<month>[a-z]+)(?: (?<year>\d{4}))?$/,
  /^(?<month>[a-z]+) (?<day>\d{1,2})(?:,? (?<year>\d{4}))?$/,
  /^(?<month>[a-z]+)(?: (?<year>\d{4}))?$/,
];

export function foldText(text: string) {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/’/g, "'");
}

function toMonthIndex(month: string) {
  return /^\d+$/.test(month)
    ? Number(month) - 1
    : MONTHS.findIndex((names) => names.includes(month));
}

function toRange(year: number, month: number, day: number | null) {
  const from = new Date(year, month, day ?? 1);
  if (from.getMonth() !== month) return null;
  return {
    from,
    to: dayjs(from)
      .add(1, day === null ? "month" : "day")
      .toDate(),
  };
}

/** Local days covered by a French or English date. `to` is exclusive. */
export function parseSearchDate(text: string, now = new Date()) {
  const query = foldText(text);
  const today = dayjs(now).startOf("day");

  const offset = Object.hasOwn(DAY_OFFSETS, query) ? DAY_OFFSETS[query] : undefined;
  if (offset !== undefined) {
    const from = today.add(offset, "day");
    return { from: from.toDate(), to: from.add(1, "day").toDate() };
  }

  const groups = DATE_FORMATS.map((format) => format.exec(query)?.groups).find(Boolean);
  if (!groups?.month) return null;

  const month = toMonthIndex(groups.month);
  const day = groups.day ? Number(groups.day) : null;
  if (month < 0 || month > 11) return null;
  if (groups.year) return toRange(Number(groups.year), month, day);

  const distanceToToday = (date: Date) => Math.abs(today.diff(date));
  return (
    YEARS_AROUND_NOW.map((years) => toRange(today.year() + years, month, day))
      .filter((range) => range !== null)
      .sort((a, b) => distanceToToday(a.from) - distanceToToday(b.from))[0] ?? null
  );
}
