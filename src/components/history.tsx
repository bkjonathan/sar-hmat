"use client";

import { useState } from "react";
import { type HistoryMetric, historySummary } from "@/domain/history";
import {
  type DatedGoal,
  type DiaryEntry,
  diaryDateLabel,
} from "@/domain/journal";
import { type Display, displayNumber } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";

export function History({
  entries,
  goals,
  date,
  display,
  selectDate,
}: {
  entries: readonly DiaryEntry[];
  goals: readonly DatedGoal[];
  date: string;
  display: Display;
  selectDate: (date: string) => void;
}) {
  const { language, t } = useLanguage();
  const [length, setLength] = useState<7 | 30>(7);
  const [metric, setMetric] = useState<HistoryMetric>("protein");
  const summary = historySummary(entries, goals, date, length);
  const max = Math.max(1, ...summary.days.map((day) => day[metric] ?? 0));
  const unit = metric === "protein" ? "g" : "kcal";
  const start = summary.days[0].date;
  return (
    <section
      className="settings-card history-summary stack"
      aria-labelledby="history-summary-heading"
    >
      <div className="history-controls">
        <h2 id="history-summary-heading">{t("historyTrends")}</h2>
        <div className="actions">
          {([7, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={days === length}
              className={days === length ? "primary" : "secondary"}
              onClick={() => setLength(days)}
            >
              {t("historyDays", { count: String(days) })}
            </button>
          ))}
        </div>
      </div>
      <dl className="history-stats">
        <div>
          <dt>{t("averageProtein")}</dt>
          <dd>{displayNumber(summary.protein, display.protein)} g</dd>
        </div>
        <div>
          <dt>{t("averageCalories")}</dt>
          <dd>{displayNumber(summary.kcal, display.kcal)} kcal</dd>
        </div>
        <div>
          <dt>{t("proteinStreak")}</dt>
          <dd>
            {summary.streak === 1
              ? t("oneDay")
              : t("historyDays", { count: String(summary.streak) })}
          </dd>
        </div>
      </dl>
      <p className="muted">{t("historyMethod")}</p>
      <label className="field history-metric">
        {t("trendChart")}
        <select
          value={metric}
          onChange={(event) => setMetric(event.target.value as HistoryMetric)}
        >
          <option value="protein">{t("protein")}</option>
          <option value="kcal">{t("caloriesLogged")}</option>
        </select>
      </label>
      <figure className="history-chart">
        <div className="history-plot">
          <div className="history-axis" aria-hidden="true">
            <span>
              {displayNumber(max, display[metric])} {unit}
            </span>
            <span>0</span>
          </div>
          <div className="history-bars">
            {summary.days.map((day) => {
              const amount = day[metric];
              const value =
                amount === null
                  ? t(day.logged ? "historyUnknown" : "historyEmptyDay")
                  : `${displayNumber(amount, display[metric])} ${unit}`;
              const label = `${diaryDateLabel(day.date, language)} · ${value}`;
              return (
                <button
                  key={day.date}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => selectDate(day.date)}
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
          <time dateTime={start}>{start}</time>
          <time dateTime={date}>{date}</time>
        </figcaption>
      </figure>
    </section>
  );
}
