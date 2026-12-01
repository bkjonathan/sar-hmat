"use client";

import { useState } from "react";
import {
  type DiaryEntry,
  entryFor,
  type Meal,
  meals,
  type PersonalFood,
} from "@/domain/journal";
import {
  calculate,
  type Display,
  type Food,
  type Quantity,
  type Unit,
} from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { FoodEditor } from "./food-editor";
import { FoodSearch, Macro, QuantityFields, quantity } from "./food-fields";
import { Panel } from "./ui";

export type LogDraft = {
  date: string;
  meal: Meal;
  entry?: DiaryEntry;
  recoveryId?: string;
  food?: Food;
  portion?: Quantity;
};

export function Logger({
  draft,
  foods,
  recent,
  display,
  visible,
  onClose,
  onSave,
  onFood,
  onDelete,
  onCalculations,
  offline,
}: {
  draft: LogDraft;
  foods: readonly Food[];
  recent: readonly Food[];
  display: Display;
  visible: boolean;
  onClose: () => void;
  onSave: (entry: DiaryEntry) => void;
  onFood: (food: PersonalFood) => void;
  onDelete: (entry: DiaryEntry) => void;
  onCalculations: (foodId: string) => void;
  offline: boolean;
}) {
  const {
    foodName,
    labels: { meals: mealLabels },
    t,
  } = useLanguage();
  const previous = draft.entry;
  const [meal, setMeal] = useState(draft.meal);
  const [food, setFood] = useState(previous?.food ?? draft.food);
  const [amount, setAmount] = useState(
    String(
      previous?.calculation.portion.amount ??
        draft.portion?.amount ??
        draft.food?.reference.amount ??
        "",
    ),
  );
  const [unit, setUnit] = useState<Unit>(
    previous?.calculation.portion.unit ??
      draft.portion?.unit ??
      draft.food?.reference.unit ??
      "g",
  );
  const [addingFood, setAddingFood] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tried, setTried] = useState(false);
  const current =
    food &&
    foods.find(
      (item) => item.id === food.id && item.revision !== food.revision,
    );
  const portion = quantity(amount, unit);
  const result = food && portion ? calculate(food, portion) : null;
  const updated = current && portion ? calculate(current, portion) : null;

  function selectFood(selected: Food) {
    setFood(selected);
    setAmount(String(suggestedAmount(selected)));
    setUnit(selected.reference.unit);
    setAddingFood(false);
    setTried(false);
  }

  return (
    <Panel
      open={visible}
      title={previous ? t("editFoodEntry") : t("logFood")}
      onClose={onClose}
    >
      {addingFood ? (
        <div className="panel-body">
          <h3>{t("newFood")}</h3>
          <FoodEditor
            display={display}
            suggestions={offline ? "offline" : "online"}
            onCancel={() => setAddingFood(false)}
            onSave={(item) => {
              onFood(item);
              selectFood(item);
            }}
          />
        </div>
      ) : (
        <form
          className="panel-form"
          onSubmit={(event) => {
            event.preventDefault();
            setTried(true);
            if (!food || !portion) return;
            const entry = entryFor(draft.date, meal, food, portion, previous);
            if (entry) onSave(entry);
          }}
        >
          <div className="panel-body stack">
            <label className="field">
              {t("meal")}
              <select
                value={meal}
                onChange={(event) => setMeal(event.target.value as Meal)}
              >
                {meals.map((option) => (
                  <option key={option} value={option}>
                    {mealLabels[option]}
                  </option>
                ))}
              </select>
            </label>
            {food ? (
              <>
                <div className="actions">
                  <h3>{foodName(food)}</h3>
                  {!previous && (
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => setFood(undefined)}
                    >
                      {t("chooseAgain")}
                    </button>
                  )}
                </div>
                <QuantityFields
                  value={amount}
                  unit={unit}
                  onChange={setAmount}
                  onUnit={setUnit}
                />
                {result ? (
                  <output className="callout">
                    <Macro value={result.nutrients} display={display} />
                  </output>
                ) : (
                  (tried || amount) && (
                    <p role="alert" className="error">
                      {t(portion ? "conversionError" : "amountError")}
                    </p>
                  )
                )}
                {foods.some((item) => item.id === food.id) && (
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => onCalculations(food.id)}
                  >
                    {t("viewCalculations")}
                  </button>
                )}
                {current && (
                  <div className="callout stack">
                    <p>{t("updatedValuesPrompt")}</p>
                    {result && (
                      <p>
                        {t("previous")}{" "}
                        <Macro value={result.nutrients} display={display} />
                      </p>
                    )}
                    {updated && (
                      <p>
                        {t("current")}{" "}
                        <Macro value={updated.nutrients} display={display} />
                      </p>
                    )}
                    {!updated && (
                      <p className="error">{t("conversionError")}</p>
                    )}
                    <button
                      className="secondary"
                      type="button"
                      disabled={!updated}
                      onClick={() => setFood(current)}
                    >
                      {t("useCurrentValues")}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <FoodSearch
                  foods={foods}
                  recent={recent}
                  offline={offline}
                  onSelect={selectFood}
                />
                <button
                  className="secondary"
                  type="button"
                  onClick={() => setAddingFood(true)}
                >
                  {t("addNewFood")}
                </button>
              </>
            )}
            {confirmDelete && previous && (
              <div className="callout stack">
                <p>{t("deleteEntryPrompt")}</p>
                <div className="actions">
                  <button
                    className="danger"
                    type="button"
                    onClick={() => onDelete(previous)}
                  >
                    {t("confirmDelete")}
                  </button>
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                  >
                    {t("keepEntry")}
                  </button>
                </div>
              </div>
            )}
          </div>
          {food && (
            <footer className="panel-footer actions">
              <button className="primary" type="submit">
                {t("saveEntry")}
              </button>
              {previous && (
                <button
                  className="secondary"
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                >
                  {t("delete")}
                </button>
              )}
            </footer>
          )}
        </form>
      )}
    </Panel>
  );
}

function suggestedAmount(food: Food): number {
  if (food.source.kind !== "recipe") return food.reference.amount;
  return food.reference.unit === "piece"
    ? 1
    : Math.min(100, food.reference.amount);
}
