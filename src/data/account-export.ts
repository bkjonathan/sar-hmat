import type { User } from "firebase/auth";
import { todayInZone } from "../../functions/menu-calendar.js";
import { localDate } from "../domain/dates.ts";
import { type Meal, meals } from "../domain/model.ts";
import { callFunction } from "./call-function.ts";

export type RecordRow = {
  section: string;
  id: string;
  value: Record<string, unknown>;
};
type Time = { seconds: number; nanoseconds: number };
type Page = { records: RecordRow[]; after: string | null; readTime: Time };

function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

const csvColumns = [
  "date",
  "meal",
  "food_name",
  "amount",
  "unit",
  "kcal",
  "protein_g",
  "carbs_g",
  "fat_g",
  "fiber_g",
];

/** One decimal, or blank when unknown. */
function oneDecimal(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? String(Math.round(value * 10) / 10)
    : "";
}

/** The diary as a spreadsheet: one row per entry, oldest first. */
export function diaryCsv(rows: readonly RecordRow[]): string {
  const logs = rows
    .filter((row) => row.section === "logs")
    .map((row) => row.value)
    .sort(
      (left, right) =>
        String(left.date).localeCompare(String(right.date)) ||
        meals.indexOf(left.meal as Meal) - meals.indexOf(right.meal as Meal),
    );
  // A byte order mark lets Excel read the Myanmar text as UTF-8.
  return `\uFEFF${[
    csvColumns,
    ...logs.map((log) => {
      const nutrients = (log.nutrients ?? {}) as Record<string, unknown>;
      return [
        log.date,
        log.meal,
        log.name,
        oneDecimal(log.amount),
        log.unit,
        ...["kcal", "protein", "carbs", "fat", "fiber"].map((key) =>
          oneDecimal(nutrients[key]),
        ),
      ];
    }),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n")}\r\n`;
}

/** Today in the profile's time zone, for the file name. */
function fileDate(timeZone: string) {
  try {
    return todayInZone(timeZone);
  } catch {
    return localDate();
  }
}

/**
 * JSON is the complete backup of every record; CSV is the diary alone, one
 * readable row per entry.
 */
export async function downloadAccount(
  user: User,
  format: "csv" | "json",
  timeZone: string,
) {
  const rows: RecordRow[] =
    format === "json"
      ? [
          {
            section: "account",
            id: user.uid,
            value: {
              email: user.email,
              createdAt: user.metadata.creationTime ?? null,
            },
          },
        ]
      : [];
  let readTime: Time | undefined;
  const sections =
    format === "json"
      ? ["profile", "foods", "savedMeals", "logs", "weeks", "settings"]
      : ["logs"];
  for (const section of sections) {
    let after: string | null = null;
    do {
      const input: { section: string; after?: string; readTime?: Time } = {
        section,
        ...(after && { after }),
        ...(readTime && { readTime }),
      };
      const page: Page = await callFunction<typeof input, Page>(
        "exportAccount",
        input,
        60000,
      );
      rows.push(...page.records);
      readTime = page.readTime;
      after = page.after;
    } while (after);
  }
  const exportedAt = new Date().toISOString();
  let content: string;
  if (format === "json") {
    const states = await callFunction<
      Record<string, never>,
      Record<string, boolean>
    >("getMenuConnectionStatus", {}, 15000);
    for (const [id, connected] of Object.entries(states)) {
      rows.push({ section: "connections", id, value: { connected } });
    }
    content = JSON.stringify({ exportedAt, records: rows }, null, 2);
  } else {
    content = diaryCsv(rows);
  }
  const url = URL.createObjectURL(
    new Blob([content], {
      type: format === "json" ? "application/json" : "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `sar-hmat-${fileDate(timeZone)}.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
