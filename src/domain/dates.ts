// Calendar dates are local "YYYY-MM-DD" strings.
import { addDays, weekOf } from "../../functions/menu-calendar.js";

export { addDays, weekOf };

/** True for a real "YYYY-MM-DD" calendar date, such as not 2026-02-31. */
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/**
 * The day a "#history/<date>" link asks for: undefined when no date is given,
 * today for an invalid date, and never later than today.
 */
export function routeDate(
  value: string | undefined,
  today: string,
): string | undefined {
  if (!value) return undefined;
  if (!isCalendarDate(value)) return today;
  return value > today ? today : value;
}

export function localDate(date = new Date()): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

const months = [
  "ဇန်နဝါရီ",
  "ဖေဖော်ဝါရီ",
  "မတ်",
  "ဧပြီ",
  "မေ",
  "ဇွန်",
  "ဇူလိုင်",
  "ဩဂုတ်",
  "စက်တင်ဘာ",
  "အောက်တိုဘာ",
  "နိုဝင်ဘာ",
  "ဒီဇင်ဘာ",
];
const weekdays = [
  "တနင်္ဂနွေ",
  "တနင်္လာ",
  "အင်္ဂါ",
  "ဗုဒ္ဓဟူး",
  "ကြာသပတေး",
  "သောကြာ",
  "စနေ",
];

// The one-syllable forms used on Myanmar calendars.
const weekdaysShort = ["နွေ", "လာ", "ဂါ", "ဟူး", "ကြာ", "သော", "နေ"];

const englishDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function diaryDateLabel(value: string, language: "my" | "en"): string {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (!Number.isFinite(date.getTime())) return "";
  if (language === "en") return englishDate.format(date);
  return `${weekdays[date.getDay()]}၊ ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

const englishParts = {
  weekday: new Intl.DateTimeFormat("en-GB", { weekday: "long" }),
  weekdayShort: new Intl.DateTimeFormat("en-GB", { weekday: "short" }),
  month: new Intl.DateTimeFormat("en-GB", { month: "long" }),
  monthShort: new Intl.DateTimeFormat("en-GB", { month: "short" }),
};

/** Calendar pieces for compact labels such as a week strip or day header. */
export function dateParts(value: string, language: "my" | "en") {
  const date = new Date(`${value}T12:00:00`);
  const valid = Number.isFinite(date.getTime());
  if (!valid)
    return {
      weekday: "",
      weekdayShort: "",
      day: "",
      month: "",
      monthShort: "",
      year: "",
    };
  const english = language === "en";
  return {
    weekday: english
      ? englishParts.weekday.format(date)
      : weekdays[date.getDay()],
    weekdayShort: english
      ? englishParts.weekdayShort.format(date)
      : weekdaysShort[date.getDay()],
    day: String(date.getDate()),
    month: english ? englishParts.month.format(date) : months[date.getMonth()],
    monthShort: english
      ? englishParts.monthShort.format(date)
      : months[date.getMonth()],
    year: String(date.getFullYear()),
  };
}
