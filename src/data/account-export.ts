import type { User } from "firebase/auth";
import { callFunction } from "./call-function";

type RecordRow = {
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

export async function downloadAccount(user: User, format: "csv" | "json") {
  const rows: RecordRow[] = [
    {
      section: "account",
      id: user.uid,
      value: {
        email: user.email,
        createdAt: user.metadata.creationTime ?? null,
      },
    },
  ];
  let readTime: Time | undefined;
  for (const section of ["journal", "entries", "weeklyMenus", "settings"]) {
    let after: string | null = null;
    do {
      const input: { section: string; after?: string; readTime?: Time } = {
        section,
        ...(after && { after }),
        ...(readTime && { readTime }),
      };
      const page: Page = await callFunction<typeof input, Page>(
        "exportJournalPage",
        input,
        60000,
      );
      rows.push(...page.records);
      readTime = page.readTime;
      after = page.after;
    } while (after);
  }
  const states = await callFunction<
    Record<string, never>,
    Record<string, boolean>
  >("getMenuConnectionStatus", {}, 15000);
  for (const [id, connected] of Object.entries(states)) {
    rows.push({ section: "connections", id, value: { connected } });
  }
  const exportedAt = new Date().toISOString();
  const content =
    format === "json"
      ? JSON.stringify({ exportedAt, records: rows }, null, 2)
      : "\uFEFF" +
        [
          [
            "section",
            "id",
            "date",
            "name",
            "kcal",
            "protein",
            "carbs",
            "fat",
            "fiber",
            "value_json",
          ],
          ...rows.map(({ section, id, value }) => {
            const food = value.food as { name?: string } | undefined;
            const calculation = value.calculation as
              | { nutrients?: Record<string, number | null> }
              | undefined;
            const nutrients =
              calculation?.nutrients ??
              (value.nutrients as Record<string, number | null> | undefined);
            return [
              section,
              id,
              value.date,
              food?.name ?? value.name,
              ...["kcal", "protein", "carbs", "fat", "fiber"].map(
                (k) => nutrients?.[k],
              ),
              JSON.stringify(value),
            ];
          }),
        ]
          .map((row) => row.map(csvCell).join(","))
          .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([content], {
      type: format === "json" ? "application/json" : "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `sar-hmat-${exportedAt.slice(0, 10)}.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
