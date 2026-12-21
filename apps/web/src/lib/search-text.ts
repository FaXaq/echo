import type { Locale } from "@echo/i18n";
import { en, fr, ParsingComponents } from "chrono-node";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";

dayjs.extend(isoWeek);

const FRENCH_MONTHS = [
  "janvier",
  "f[ée]vrier",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "ao[ûu]t",
  "septembre",
  "octobre",
  "novembre",
  "d[ée]cembre",
];
const FRENCH_MONTH = new RegExp(`^\\s*(${FRENCH_MONTHS.join("|")})(?:\\s+(\\d{4}))?\\s*$`, "i");

// Chrono only reads French months after a day: this adds "mars" and "janvier 2027".
const french = fr.casual.clone();
french.parsers.push({
  pattern: () => FRENCH_MONTH,
  extract: (context, [, name, year]) => {
    const month = FRENCH_MONTHS.findIndex((month) => new RegExp(month, "i").test(name)) + 1;
    if (year) return context.createParsingComponents({ month, year: Number(year) }).imply("day", 1);

    const { refDate } = context;
    const yearsToClosest = Math.round((refDate.getMonth() + 1 - month) / 12);
    return context
      .createParsingComponents({ month })
      .imply("day", 1)
      .imply("year", refDate.getFullYear() + yearsToClosest);
  },
});

// Chrono needs an article, and the accent of "année": this adds "mois prochain" and "annee derniere".
french.parsers.push({
  pattern: () =>
    /^\s*(semaine|mois|ann[ée]e)\s+(prochaine?|suivante?|derni[èe]re?|pass[ée]e?)\s*$/i,
  extract: ({ refDate }, [, unit, modifier]) => {
    const [date] = fr.parse(`la ${unit.replace(/annee/i, "année")} ${modifier}`, refDate);
    return date?.start instanceof ParsingComponents ? date.start : null;
  },
});

french.parsers.push({
  pattern: () => /^\s*(?:cette\s+(semaine|ann[ée]e)|ce\s+(mois))(?:[-\s]ci)?\s*$/i,
  extract: ({ refDate }, [, weekOrYear, month]) => {
    const thisYear = { year: refDate.getFullYear() };
    const thisMonth = { ...thisYear, month: refDate.getMonth() + 1 };
    if (month) return thisMonth;
    return /semaine/i.test(weekOrYear) ? { ...thisMonth, day: refDate.getDate() } : thisYear;
  },
});

const dateParsers = { en, fr: french };

export function foldText(text: string) {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/’/g, "'");
}

/** The day, week, month or year named in the text, in local time. `to` is exclusive. */
export function parseSearchDate(text: string, locale: Locale, now = new Date()) {
  const [date] = dateParsers[locale].parse(text, now);
  if (!date) return null;

  const { start, end } = date;

  // Chrono reads "next week" as a single day, and "this week" as the Sunday before.
  if (/semaine|week(?!-?end)/i.test(date.text) && !start.isCertain("weekday")) {
    const monday = dayjs(start.isCertain("day") ? start.date() : now).startOf("isoWeek");
    return { from: monday.toDate(), to: monday.add(1, "week").toDate() };
  }

  const unit = (["day", "month", "year"] as const).find((unit) => start.isCertain(unit)) ?? "day";
  return {
    from: dayjs(start.date()).startOf(unit).toDate(),
    to: dayjs((end ?? start).date())
      .startOf(unit)
      .add(1, unit)
      .toDate(),
  };
}
