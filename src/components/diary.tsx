"use client";

import type { DatedGoal, DiaryEntry, Meal } from "@/domain/journal";
import { mealLabels } from "@/domain/journal";
import {
  type Display,
  displayNumber,
  totalNutrients,
  unitLabels,
} from "@/domain/nutrition";
import { Macro } from "./food-fields";
import { Icon, type IconName } from "./ui";

const mealIcons: Record<Meal, IconName> = {
  breakfast: "sun",
  lunch: "bowl",
  dinner: "moon",
  snack: "foods",
};

export function Totals({
  entries,
  goal,
  display,
}: {
  entries: readonly DiaryEntry[];
  goal: DatedGoal;
  display: Display;
}) {
  const totals = totalNutrients(
    entries.map((item) => item.calculation.nutrients),
  );
  const delta = goal.protein - totals.protein;
  return (
    <section className="totals" aria-labelledby="protein-heading">
      <h2 id="protein-heading">ပရိုတင်း</h2>
      <p className="protein-number">
        <strong>{displayNumber(totals.protein, display.protein)}</strong>{" "}
        <span>/ {displayNumber(goal.protein, display.protein)} g</span>
      </p>
      <progress
        value={Math.min(totals.protein, goal.protein)}
        max={goal.protein}
        aria-label="ပရိုတင်း ပန်းတိုင်"
      />
      <p className="remaining">
        {delta > 0 ? (
          <>
            ပန်းတိုင်ရောက်ဖို့{" "}
            <strong>{displayNumber(delta, display.protein)} g</strong> လိုသေးတယ်
          </>
        ) : delta < 0 ? (
          <>
            ပန်းတိုင်ထက် <strong>{displayNumber(-delta, display.protein)} g</strong>{" "}
            ကျော်တယ်
          </>
        ) : (
          "ပရိုတင်း ပန်းတိုင် ပြည့်ပြီ"
        )}
      </p>
      <div className="energy">
        <span>စားထားတဲ့ ကယ်လိုရီ</span>
        <strong>
          {displayNumber(totals.kcal, display.kcal)}{" "}
          <small>
            kcal
            {goal.kcal !== null && (
              <> / {displayNumber(goal.kcal, display.kcal)}</>
            )}
          </small>
        </strong>
      </div>
      {(totals.unknownKcal > 0 || totals.unknownProtein > 0) && (
        <p className="remaining">မသိတဲ့ အာဟာရတန်ဖိုးတွေကို စုစုပေါင်းမှာ ချန်ထားပါတယ်။</p>
      )}
    </section>
  );
}

export function Diary({
  entries,
  display,
  onAdd,
  onEdit,
}: {
  entries: readonly DiaryEntry[];
  display: Display;
  onAdd: (meal: Meal) => void;
  onEdit: (entry: DiaryEntry) => void;
}) {
  return (
    <section className="diary" aria-labelledby="diary-heading">
      <h2 id="diary-heading">စားသောက်မှတ်တမ်း</h2>
      {(Object.keys(mealLabels) as Meal[]).map((meal) => {
        const items = entries
          .filter((item) => item.meal === meal)
          .sort(
            (left, right) =>
              left.createdAt.localeCompare(right.createdAt) ||
              left.id.localeCompare(right.id),
          );
        return (
          <section className="meal" key={meal}>
            <header>
              <span className="meal-icon">
                <Icon name={mealIcons[meal]} />
              </span>
              <h3>{mealLabels[meal]}</h3>
              <button
                className="icon-button"
                aria-label={`${mealLabels[meal]} ထည့်မယ်`}
                type="button"
                onClick={() => onAdd(meal)}
              >
                <Icon name="plus" />
              </button>
            </header>
            {items.length === 0 ? (
              <p className="empty-meal">စားထားတာ မထည့်ရသေးပါ</p>
            ) : (
              <ul className="entry-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="entry-button"
                      aria-label={`${item.food.name} ပြင်မယ်`}
                      onClick={() => onEdit(item)}
                    >
                      <span>
                        <strong>{item.food.name}</strong>
                        <small>
                          {item.calculation.portion.amount}{" "}
                          {unitLabels[item.calculation.portion.unit]}
                        </small>
                      </span>
                      <Macro
                        value={item.calculation.nutrients}
                        display={display}
                      />
                      <Icon name="more" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </section>
  );
}
