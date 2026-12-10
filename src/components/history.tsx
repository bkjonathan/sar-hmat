"use client";

import { useState } from "react";
import { dateParts, diaryDateLabel } from "@/domain/dates";
import { type TrendMetric, trends } from "@/domain/diary";
import type { Log, Profile } from "@/domain/model";
import { displayNumber } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { Segmented } from "./ui";

/** Protein and calorie trends for the 7 or 30 days ending on `date`. */
export function Trends({
  logs,
  goals,
  date,
  onDate,
}: {
  /** Logs of at least the 30 days ending on `date`. */
  logs: readonly Log[];
  goals: Profile["goals"];
  date: string;
  onDate: (date: string) => void;
}) {
  const { language, t } = useLanguage();
  const [length, setLength] = useState<7 | 30>(7);
  const [metric, setMetric] = useState<TrendMetric>("protein");
  const summary = trends(logs, goals, date, length);
  const target = goals[metric];
  const max = Math.max(
    1,
    target ?? 0,
    ...summary.days.map((day) => day[metric] ?? 0),
  );
  const unit = metric === "protein" ? "g" : "kcal";
  const start = summary.days[0].date;
  const short = (value: string) => {
    const parts = dateParts(value, language);
    return `${parts.day} ${parts.monthShort}`;
  };
  return (
    <section
      className="card history-summary stack"
      aria-labelledby="history-summary-heading"
    >
      <div className="history-controls">
        <h2 id="history-summary-heading">{t("historyTrends")}</h2>
        <Segmented
          label={t("historyTrends")}
          value={length}
          options={([7, 30] as const).map((days) => ({
            value: days,
            label: t("historyDays", { count: String(days) }),
          }))}
          onChange={setLength}
        />
      </div>
      <dl className="history-stats">
        <div data-tone="accent">
          <dt>{t("averageProtein")}</dt>
          <dd>
            {displayNumber(summary.protein)} <small>g</small>
          </dd>
        </div>
        <div data-tone="orange">
          <dt>{t("averageCalories")}</dt>
          <dd>
            {displayNumber(summary.kcal)} <small>kcal</small>
          </dd>
        </div>
        <div data-tone="green">
          <dt>{t("proteinStreak")}</dt>
          <dd>
            {summary.streak === 1
              ? t("oneDay")
              : t("historyDays", { count: String(summary.streak) })}
          </dd>
        </div>
      </dl>
      <Segmented
        className="history-metric"
        label={t("trendChart")}
        value={metric}
        options={[
          { value: "protein" as const, label: t("protein") },
          { value: "kcal" as const, label: t("calories") },
        ]}
        onChange={setMetric}
      />
      <figure className="history-chart" data-metric={metric}>
        <div className="history-plot">
          <div className="history-axis" aria-hidden="true">
            <span>
              {displayNumber(max)} {unit}
            </span>
            <span>0</span>
          </div>
          <div className="history-bars" data-length={length}>
            {target !== null && (
              <span
                className="history-goal"
                aria-hidden="true"
                style={{ bottom: `${(target / max) * 100}%` }}
              />
            )}
            {summary.days.map((day) => {
              const amount = day[metric];
              const value =
                amount === null
                  ? t(day.logged ? "historyUnknown" : "historyEmptyDay")
                  : `${displayNumber(amount)} ${unit}`;
              const label = `${diaryDateLabel(day.date, language)} · ${value}`;
              return (
                <button
                  key={day.date}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-current={day.date === date ? "date" : undefined}
                  data-met={
                    amount !== null && target !== null && amount >= target
                      ? true
                      : undefined
                  }
                  onClick={() => onDate(day.date)}
                >
                  {amount !== null && (
                    <span
                      style={{
                        height: `${Math.max(1, (amount / max) * 100)}%`,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <figcaption>
          <time dateTime={start}>{short(start)}</time>
          <time dateTime={date}>{short(date)}</time>
        </figcaption>
      </figure>
      <p className="footnote">{t("historyMethod")}</p>
    </section>
  );
}
