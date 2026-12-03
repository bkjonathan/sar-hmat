import {
  type DatedGoal,
  type DiaryEntry,
  goalOn,
  localDate,
} from "./journal.ts";

export type HistoryMetric = "protein" | "kcal";

export function historySummary(
  entries: readonly DiaryEntry[],
  goals: readonly DatedGoal[],
  end: string,
  length: 7 | 30,
) {
  const cursor = new Date(`${end}T12:00:00`);
  const byDate = new Map<
    string,
    { protein: number | null; kcal: number | null }
  >();
  for (const entry of entries) {
    const totals = byDate.get(entry.date) ?? { protein: 0, kcal: 0 };
    for (const metric of ["protein", "kcal"] as const) {
      const amount = entry.calculation.nutrients[metric];
      totals[metric] =
        totals[metric] === null || amount === null
          ? null
          : totals[metric] + amount;
    }
    byDate.set(entry.date, totals);
  }
  cursor.setDate(cursor.getDate() - length + 1);
  const days = Array.from({ length }, () => {
    const date = localDate(cursor);
    const totals = byDate.get(date);
    cursor.setDate(cursor.getDate() + 1);
    return {
      date,
      logged: !!totals,
      protein: totals?.protein ?? null,
      kcal: totals?.kcal ?? null,
      goal: goalOn(goals, date),
    };
  });
  function average(metric: HistoryMetric) {
    const known = days.flatMap((day) =>
      day[metric] === null ? [] : [day[metric]],
    );
    return known.length
      ? known.reduce((sum, value) => sum + value, 0) / known.length
      : null;
  }
  let streak = 0;
  for (const day of days) {
    streak =
      day.protein !== null &&
      day.goal.protein !== null &&
      day.protein >= day.goal.protein
        ? streak + 1
        : 0;
  }
  return { days, protein: average("protein"), kcal: average("kcal"), streak };
}
