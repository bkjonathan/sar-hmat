"use client";

import { useState } from "react";
import {
  currentFoods,
  goalOn,
  type JournalData,
  preferences,
  type Save,
} from "@/domain/journal";
import {
  availableUnits,
  calculate,
  displayNumber,
  type Food,
  type Precision,
  parseAmount,
  type Unit,
} from "@/domain/nutrition";
import { sourceDetailText } from "@/i18n/labels";
import { useLanguage } from "@/i18n/language";
import { FoodEditor } from "./food-editor";
import { FoodSearch, Macro, QuantityFields, quantity } from "./food-fields";
import { LanguageSwitch } from "./language-switch";
import { Icon, Select } from "./ui";

export function Settings({
  data,
  save,
  today,
  calculation,
  initialFood,
}: {
  data: JournalData;
  save: Save;
  today: string;
  calculation: boolean;
  initialFood?: string;
}) {
  const {
    labels: { preparations, sources },
    t,
  } = useLanguage();
  const foods = currentFoods(data.foods, data.recipes);
  const [foodId, setFoodId] = useState(initialFood ?? foods[0]?.id);
  const [editing, setEditing] = useState(false);
  const food = foods.find((item) => item.id === foodId);
  const display = preferences(data);

  return (
    <div className="settings stack">
      {!calculation ? (
        <>
          <section className="group">
            <h2 className="group-title">{t("preferencesGroup")}</h2>
            <div className="list">
              <div className="row settings-language">
                <span className="row-icon" data-tone="blue">
                  <Icon name="globe" />
                </span>
                <h3 className="row-label">{t("language")}</h3>
                <LanguageSwitch
                  onChange={(language) =>
                    save([
                      {
                        collection: "preferences",
                        id: "display",
                        value: { ...display, id: "display", language },
                      },
                    ])
                  }
                />
              </div>
              <a className="row row-button settings-link" href="#calculations">
                <span className="row-icon" data-tone="gray">
                  <Icon name="chart" />
                </span>
                <span className="row-label">{t("calculations")}</span>
                <Icon name="chevron" />
              </a>
              <a className="row row-button settings-link" href="/guide">
                <span className="row-icon" data-tone="blue">
                  <Icon name="help" />
                </span>
                <span className="row-label">{t("userGuide")}</span>
                <Icon name="chevron" />
              </a>
            </div>
          </section>
          <Goals data={data} save={save} today={today} />
        </>
      ) : (
        <>
          <a className="back-link" href="#settings">
            <Icon name="back" />
            {t("settings")}
          </a>
          <section className="settings-card stack">
            <h2>{t("calculations")}</h2>
            <p>{t("formulaDescription")}</p>
            <p className="muted">{t("roundingDescription")}</p>
            <details>
              <summary>{t("chooseTestFood")}</summary>
              <FoodSearch
                foods={foods}
                onSelect={(selected) => {
                  setFoodId(selected.id);
                  setEditing(false);
                }}
              />
            </details>
            {food && <Trial key={food.id} food={food} display={display} />}
            {food && (
              <div className="stack">
                <p>
                  {preparations[food.preparation]} · {sources[food.source.kind]}
                  {sourceDetailText(food.source, t) &&
                    ` · ${sourceDetailText(food.source, t)}`}
                </p>
                {food.source.url && (
                  <a href={food.source.url} target="_blank" rel="noreferrer">
                    {t("viewSource")}
                  </a>
                )}
                <p className="muted">
                  {t("revision")} {food.revision}
                </p>
                {food.source.kind !== "recipe" &&
                  (editing ? (
                    <FoodEditor
                      key={food.id}
                      food={food}
                      personal={data.foods.find((item) => item.id === food.id)}
                      display={display}
                      onSave={(value) => {
                        save([{ collection: "foods", id: value.id, value }]);
                        setEditing(false);
                      }}
                      onRestore={() => {
                        save([{ collection: "foods", id: food.id }]);
                        setEditing(false);
                      }}
                      onCancel={() => setEditing(false)}
                    />
                  ) : (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setEditing(true)}
                    >
                      {t("editReference")}
                    </button>
                  ))}
              </div>
            )}
          </section>
          <section className="settings-card stack">
            <h2>{t("decimalDisplay")}</h2>
            <div className="fields">
              {(["kcal", "protein"] as const).map((key) => (
                <Select
                  key={key}
                  label={
                    key === "kcal" ? t("calorieDecimals") : t("proteinDecimals")
                  }
                  value={display[key]}
                  options={([0, 1, 2] as const).map((places) => ({
                    value: places,
                    label: String(places),
                  }))}
                  onChange={(places: Precision) =>
                    save([
                      {
                        collection: "preferences",
                        id: "display",
                        value: { id: "display", ...display, [key]: places },
                      },
                    ])
                  }
                />
              ))}
            </div>
            <p>
              {t("displayExample")}{" "}
              <Macro
                value={{ kcal: 213.5, protein: 8.123 }}
                display={display}
              />
            </p>
          </section>
        </>
      )}
    </div>
  );
}

function Goals({
  data,
  save,
  today,
}: {
  data: JournalData;
  save: Save;
  today: string;
}) {
  const { t } = useLanguage();
  const [date, setDate] = useState("");
  const active = goalOn(data.goals, today);
  const effective = date || active.id || today;
  const goal = goalOn(data.goals, effective);
  return (
    <section className="group">
      <h2 className="group-title">{t("dailyGoals")}</h2>
      <div className="card stack">
        <label className="field">
          {t("effectiveDate")}
          <input
            type="date"
            value={effective}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <p className="muted">
          {goal.id ? t("storedGoalDate", { date: goal.id }) : t("unsavedGoals")}
        </p>
        <GoalForm
          key={`${effective}/${goal.protein}/${goal.kcal}`}
          protein={goal.protein}
          kcal={goal.kcal}
          onSave={(protein, kcal) => {
            if (effective)
              save([
                {
                  collection: "goals",
                  id: effective,
                  value: { id: effective, protein, kcal },
                },
              ]);
          }}
        />
      </div>
    </section>
  );
}

function parseGoal(input: string) {
  const value = input
    .trim()
    .replace(/[၀-၉]/g, (digit) => String(digit.charCodeAt(0) - 0x1040));
  const amount = parseAmount(
    /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(value)
      ? value.replaceAll(",", "")
      : value,
  );
  return amount !== null && amount <= 1_000_000 ? amount : null;
}

export function GoalForm({
  protein,
  kcal,
  onSave,
}: {
  protein: number | null;
  kcal: number | null;
  onSave: (protein: number, kcal: number | null) => void;
}) {
  const { t } = useLanguage();
  const [p, setP] = useState(protein?.toString() ?? "");
  const [k, setK] = useState(kcal?.toString() ?? "");
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const nextP = parseGoal(p);
        const nextK = parseGoal(k);
        if (nextP === null || (k.trim() && nextK === null)) {
          setError(true);
          return;
        }
        onSave(nextP, nextK);
        setError(false);
        setSaved(true);
      }}
    >
      <div className="fields">
        <label className="field">
          {t("dailyProtein")}
          <input
            inputMode="decimal"
            value={p}
            onChange={(event) => {
              setP(event.target.value);
              setSaved(false);
            }}
          />
        </label>
        <label className="field">
          {t("dailyCalories")}
          <input
            inputMode="decimal"
            value={k}
            onChange={(event) => {
              setK(event.target.value);
              setSaved(false);
            }}
            placeholder={t("leaveGoalBlank")}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="error">
          {t("goalError")}
        </p>
      )}
      {saved && <output className="callout">{t("goalsSaved")}</output>}
      <button className="primary block" type="submit">
        {t("saveGoals")}
      </button>
    </form>
  );
}

function Trial({
  food,
  display,
}: {
  food: Food;
  display: ReturnType<typeof preferences>;
}) {
  const {
    foodName,
    labels: { units: unitLabels },
    t,
  } = useLanguage();
  const [unit, setUnit] = useState<Unit>(food.reference.unit);
  const [amount, setAmount] = useState(String(food.reference.amount));
  const portion = quantity(amount, unit);
  const result = portion && calculate(food, portion);
  return (
    <div className="callout stack">
      <h3>{foodName(food)}</h3>
      <QuantityFields
        choices={availableUnits(food)}
        value={amount}
        unit={unit}
        onChange={setAmount}
        onUnit={setUnit}
      />
      {result ? (
        (["kcal", "protein"] as const).map((key) => (
          <p key={key} className="formula">
            {food.nutrients[key] ?? "—"}{" "}
            {key === "kcal" ? "kcal" : t("gramsProtein")} × (
            {result.normalized.amount} {unitLabels[result.normalized.unit]} ÷{" "}
            {food.reference.amount} {unitLabels[food.reference.unit]}) ={" "}
            {result.nutrients[key] ?? "—"}
            {" · "}
            {t("displayedValue")}{" "}
            {displayNumber(result.nutrients[key], display[key])}
          </p>
        ))
      ) : (
        <p className="error">
          {t(portion ? "conversionError" : "invalidAmount")}
        </p>
      )}
    </div>
  );
}
