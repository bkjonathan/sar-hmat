"use client";

import type { ReactNode } from "react";
import { useRef } from "react";
import { addDays, diaryDateLabel } from "@/domain/dates";
import { byCreation, dayTotals } from "@/domain/diary";
import {
  type Food,
  type Log,
  type Meal,
  meals,
  type Profile,
} from "@/domain/model";
import { displayNumber, sumNutrients } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { Icon, type IconName, Nutrition } from "./ui";

export const mealIcons: Record<Meal, IconName> = {
  breakfast: "sun",
  lunch: "bowl",
  dinner: "moon",
  snack: "foods",
};

function DateBar({
  date,
  today,
  onDate,
}: {
  date: string;
  today: string;
  onDate: (date: string) => void;
}) {
  const { language, t } = useLanguage();
  const picker = useRef<HTMLInputElement>(null);
  return (
    <div className="date-bar">
      <button
        type="button"
        className="icon-button previous-day"
        aria-label={t("previousDay")}
        onClick={() => onDate(addDays(date, -1))}
      >
        <Icon name="chevron" />
      </button>
      <label className="date-label">
        <span>
          {date === today ? t("today") : diaryDateLabel(date, language)}
        </span>
        {date === today && <small>{diaryDateLabel(date, language)}</small>}
        <input
          ref={picker}
          type="date"
          className="date-input"
          aria-label={t("chooseDate")}
          value={date}
          max={today}
          onClick={() => picker.current?.showPicker?.()}
          onChange={(event) => event.target.value && onDate(event.target.value)}
        />
      </label>
      <button
        type="button"
        className="icon-button"
        aria-label={t("nextDay")}
        disabled={date >= today}
        onClick={() => onDate(addDays(date, 1))}
      >
        <Icon name="chevron" />
      </button>
    </div>
  );
}

function Progress({
  label,
  value,
  goal,
  unit,
}: {
  label: string;
  value: number;
  goal: number | null;
  unit: string;
}) {
  return (
    <div className="progress-row">
      <span>{label}</span>
      <strong>
        {displayNumber(value)}
        {goal !== null && <small> / {displayNumber(goal)}</small>} {unit}
      </strong>
      {goal !== null && (
        <progress value={Math.min(value, goal)} max={goal} aria-label={label} />
      )}
    </div>
  );
}

export function Diary({
  date,
  today,
  logs,
  foods,
  profile,
  starter,
  onDate,
  onAdd,
  onEdit,
}: {
  date: string;
  today: string;
  /** The logs of this date. */
  logs: readonly Log[];
  foods: readonly Food[];
  profile: Profile;
  /** Shown while the account has no foods yet. */
  starter?: ReactNode;
  onDate: (date: string) => void;
  onAdd: (meal: Meal) => void;
  onEdit: (log: Log) => void;
}) {
  const { foodName, labels, t, unitName } = useLanguage();
  const totals = dayTotals(logs);
  const { goals } = profile;
  const name = (log: Log) => {
    const food = foods.find((item) => item.id === log.foodId);
    return food ? foodName(food) : log.name;
  };
  return (
    <div className="diary-view stack">
      <DateBar date={date} today={today} onDate={onDate} />
      <section className="card day-totals" aria-label={t("dailyGoals")}>
        <Progress
          label={t("calories")}
          value={totals.kcal}
          goal={goals.kcal}
          unit="kcal"
        />
        <Progress
          label={t("protein")}
          value={totals.protein}
          goal={goals.protein}
          unit="g"
        />
        {totals.unknown && <p className="footnote">{t("unknownNutrients")}</p>}
        {goals.protein === null && goals.kcal === null && (
          <a className="link-button" href="#settings">
            {t("setGoals")}
          </a>
        )}
      </section>
      {starter}
      <section className="diary" aria-label={t("foodDiary")}>
        {meals.map((meal) => {
          const items = logs
            .filter((item) => item.meal === meal)
            .sort(byCreation);
          const total = sumNutrients(items.map((item) => item.nutrients));
          return (
            <section className="meal" key={meal} data-meal={meal}>
              <header>
                <span className="meal-icon">
                  <Icon name={mealIcons[meal]} />
                </span>
                <div className="meal-label">
                  <h3>{labels.meals[meal]}</h3>
                  {items.length > 0 ? (
                    <p className="meal-total">
                      <Nutrition value={total} />
                    </p>
                  ) : (
                    <p className="empty-meal">{t("emptyMeal")}</p>
                  )}
                </div>
                <button
                  className="icon-button"
                  aria-label={t("addToMeal", { meal: labels.meals[meal] })}
                  type="button"
                  onClick={() => onAdd(meal)}
                >
                  <Icon name="plus" />
                </button>
              </header>
              {items.length > 0 && (
                <ul className="entry-list">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="entry-button"
                        aria-label={t("editEntryFor", { food: name(item) })}
                        onClick={() => onEdit(item)}
                      >
                        <span className="entry-copy">
                          <strong>{name(item)}</strong>
                          <small>
                            {item.amount} {unitName(item.unit)}
                          </small>
                        </span>
                        <Nutrition value={item.nutrients} />
                        <Icon name="chevron" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </section>
    </div>
  );
}
