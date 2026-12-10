"use client";

import { FirebaseError } from "firebase/app";
import { type ReactNode, useState } from "react";
import {
  aiErrorMessage,
  requestFoodSuggestion,
  requestRecipeFood,
} from "@/data/food-suggestions";
import { defaultPortion } from "@/domain/diary";
import type {
  BaseUnit,
  Food,
  NutrientName,
  Nutrients,
  SavedMeal,
  Source,
} from "@/domain/model";
import {
  displayNumber,
  householdUnits,
  macroMismatch,
  nutrientKeys,
  nutrientsFor,
  parseAmount,
  recipeValues,
  sumNutrients,
  type Unit,
  unitsFor,
} from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { Icon, Nutrition, Select, useUnsaved } from "./ui";
import { type UsdaFood, UsdaSearch } from "./usda-search";

export type AiState = "ready" | "setup" | "unknown";
const baseUnits: BaseUnit[] = ["g", "ml", "serving", "piece"];
const sourceKinds: Source["kind"][] = ["manual", "label", "usda", "ai"];

const newId = () => crypto.randomUUID();
const same = (left: string, right: string) =>
  left.trim().toLowerCase() === right.trim().toLowerCase();

function inputs(nutrients?: Nutrients) {
  return Object.fromEntries(
    nutrientKeys.map((key) => [key, nutrients?.[key]?.toString() ?? ""]),
  ) as Record<NutrientName, string>;
}

/** Blank means unknown. Returns undefined when a value is not a number ≥ 0. */
function parseNutrients(values: Record<NutrientName, string>) {
  const result = {} as Nutrients;
  for (const key of nutrientKeys) {
    const text = values[key].trim();
    const value = text ? parseAmount(text, true) : null;
    if (text && value === null) return undefined;
    result[key] = value;
  }
  return result;
}

/** The shared frame of every editor sheet: fields, then Save and Cancel. */
function FormFrame({
  error,
  busy,
  onSave,
  onCancel,
  remove,
  children,
}: {
  error?: Message;
  busy?: boolean;
  onSave: () => void;
  onCancel: () => void;
  remove?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <form
      className="panel-form"
      // The app shows its own bilingual errors instead of the browser's.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <div className="panel-body">
        <fieldset className="stack form-fields" disabled={busy}>
          {children}
          {error && (
            <p className="error" role="alert">
              {t(error)}
            </p>
          )}
          {remove}
        </fieldset>
      </div>
      <footer className="panel-footer actions">
        <button className="primary" type="submit" disabled={busy}>
          {t("save")}
        </button>
        <button className="secondary" type="button" onClick={onCancel}>
          {t("cancel")}
        </button>
      </footer>
    </form>
  );
}

/** A destructive action that asks once before it runs. */
export function RemoveButton({
  label,
  prompt,
  onConfirm,
}: {
  label: Message;
  prompt: Message;
  onConfirm: () => void;
}) {
  const { t } = useLanguage();
  const [asking, setAsking] = useState(false);
  return asking ? (
    <div className="callout stack">
      <p>{t(prompt)}</p>
      <div className="actions">
        <button className="danger" type="button" onClick={onConfirm}>
          {t("confirmRemove")}
        </button>
        <button
          className="secondary"
          type="button"
          onClick={() => setAsking(false)}
        >
          {t("cancel")}
        </button>
      </div>
    </div>
  ) : (
    <button
      className="link-button destructive"
      type="button"
      onClick={() => setAsking(true)}
    >
      {t(label)}
    </button>
  );
}

function NameFields({
  name,
  nameEn,
  setName,
  setNameEn,
}: {
  name: string;
  nameEn: string;
  setName: (value: string) => void;
  setNameEn: (value: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="fields">
      <label className="field">
        {t("nameMy")}
        <input
          value={name}
          maxLength={160}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="field">
        {t("englishName")}
        <input
          value={nameEn}
          maxLength={160}
          lang="en"
          onChange={(event) => setNameEn(event.target.value)}
        />
      </label>
    </div>
  );
}

function AiSetupNote({ ai, error }: { ai: AiState; error?: Message }) {
  const { t } = useLanguage();
  if (ai !== "setup" && error !== "aiSetupRequired") return null;
  return (
    <p className="muted">
      {t("aiSetupRequired")} <a href="#settings">{t("openAiSettings")}</a>
    </p>
  );
}

/** A food picker that lists ingredients and recipes in separate groups. */
function FoodSelect({
  label,
  value,
  foods,
  onChange,
}: {
  label: string;
  value: string;
  foods: readonly Food[];
  onChange: (id: string) => void;
}) {
  const { foodName, language, t } = useLanguage();
  const options = [...foods]
    .sort(
      (left, right) =>
        left.type.localeCompare(right.type) ||
        foodName(left).localeCompare(foodName(right), language),
    )
    .map((food) => ({
      value: food.id,
      label: foodName(food),
      group: t(food.type === "recipe" ? "recipes" : "ingredients"),
    }));
  return (
    <Select
      label={label}
      value={value}
      options={options}
      placeholder={t("chooseFood")}
      searchable
      required
      onChange={onChange}
    />
  );
}

export function IngredientForm({
  food,
  name: startName,
  ai,
  offline,
  onSave,
  onCancel,
  remove,
}: {
  food?: Food;
  /** The name a new food starts with, such as a planned dish's. */
  name?: string;
  ai: AiState;
  offline: boolean;
  onSave: (food: Food) => void;
  onCancel: () => void;
  remove?: ReactNode;
}) {
  const { t, labels } = useLanguage();
  const [name, setName] = useState(food?.name ?? startName ?? "");
  const [nameEn, setNameEn] = useState(food?.nameEn ?? "");
  const [amount, setAmount] = useState(String(food?.per.amount ?? 100));
  const [unit, setUnit] = useState<BaseUnit>(food?.per.unit ?? "g");
  const [values, setValues] = useState(() => inputs(food?.nutrients));
  const [portions, setPortions] = useState(() =>
    Object.entries(food?.portions ?? {}).map(
      ([key, grams]) => [key as Unit, String(grams)] as const,
    ),
  );
  const [source, setSource] = useState<Source>(
    food?.source ?? { kind: "manual" },
  );
  const [usda, setUsda] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggested, setSuggested] = useState(false);
  const [error, setError] = useState<Message>();
  useUnsaved({ name, nameEn, amount, unit, values, portions, source });
  const typedNutrients = parseNutrients(values);
  const estimate = typedNutrients && macroMismatch(typedNutrients);
  const metric = unit === "ml" ? "ml" : "g";
  const free = householdUnits.filter(
    (key) => !portions.some(([used]) => used === key),
  );

  function fill(
    next: Pick<Food, "per" | "nutrients" | "portions"> & {
      name?: string;
      nameEn?: string;
    },
    from: Source,
  ) {
    if (next.name) setName(next.name);
    if (next.nameEn) setNameEn(next.nameEn);
    setAmount(String(next.per.amount));
    setUnit(next.per.unit);
    setValues(inputs(next.nutrients));
    setPortions(
      Object.entries(next.portions).map(
        ([key, grams]) => [key as Unit, String(grams)] as const,
      ),
    );
    setSource(from);
    setError(undefined);
  }

  function importUsda(result: UsdaFood) {
    const title = result.description.slice(0, 160);
    fill(
      {
        name: name.trim() ? undefined : title,
        nameEn: title,
        per: { amount: 100, unit: "g" },
        nutrients: {
          kcal: result.kcal,
          protein: result.protein,
          carbs: result.carbs,
          fat: result.fat,
          fiber: result.fiber,
        },
        portions: {},
      },
      {
        kind: "usda",
        detail: `USDA FoodData Central · FDC ${result.fdcId}`,
        url: `https://fdc.nal.usda.gov/food-details/${result.fdcId}/nutrients`,
      },
    );
    setUsda(false);
  }

  async function fillWithAi() {
    setSuggesting(true);
    setSuggested(false);
    setError(undefined);
    try {
      const result = await requestFoodSuggestion(
        (name || nameEn).trim().slice(0, 160),
      );
      fill(
        {
          name: result.name,
          nameEn: result.english,
          per: result.reference,
          nutrients: result.nutrients,
          portions: Object.fromEntries(
            Object.entries(result.portions).flatMap(([key, portion]) =>
              portion ? [[key, portion.amount]] : [],
            ),
          ),
        },
        { kind: "ai" },
      );
      setSuggested(true);
    } catch (cause) {
      setError(
        cause instanceof FirebaseError && cause.code === "functions/not-found"
          ? "foodAiNotFound"
          : aiErrorMessage(cause, "foodAiError"),
      );
    } finally {
      setSuggesting(false);
    }
  }

  function save() {
    const per = parseAmount(amount);
    const nutrients = parseNutrients(values);
    if (!name.trim() || per === null || !nutrients) {
      setError("foodValuesError");
      return;
    }
    const sizes = portions.map(([key, grams]) => [key, parseAmount(grams)]);
    if (sizes.some(([, grams]) => grams === null)) {
      setError("portionError");
      return;
    }
    const detail = source.detail?.trim();
    onSave({
      id: food?.id ?? newId(),
      name: name.trim(),
      nameEn: nameEn.trim(),
      type: "ingredient",
      per: { amount: per, unit },
      nutrients,
      portions: Object.fromEntries(sizes),
      source: { ...source, detail: detail || undefined },
      archived: food?.archived ?? false,
      createdAt: food?.createdAt,
    });
  }

  return (
    <FormFrame
      error={error}
      busy={suggesting}
      onSave={save}
      onCancel={onCancel}
      remove={remove}
    >
      <NameFields
        name={name}
        nameEn={nameEn}
        setName={setName}
        setNameEn={setNameEn}
      />
      <div className="actions">
        <button
          type="button"
          className="secondary"
          disabled={offline || ai === "setup" || !(name || nameEn).trim()}
          onClick={() => void fillWithAi()}
        >
          <Icon name="sparkle" />
          {t("foodAiFill")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={offline}
          aria-expanded={usda}
          onClick={() => setUsda(!usda)}
        >
          <Icon name="search" />
          {t("usdaSearch")}
        </button>
      </div>
      {suggesting && <output className="muted">{t("foodAiWorking")}</output>}
      {suggested && <output className="muted">{t("foodAiReview")}</output>}
      {offline && <p className="muted">{t("foodAiOffline")}</p>}
      <AiSetupNote ai={ai} error={error} />
      {usda && <UsdaSearch offline={offline} onSelect={importUsda} />}
      <div className="fields">
        <label className="field">
          {t("referenceAmount")}
          <input
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <Select
          label={t("unit")}
          value={unit}
          options={baseUnits.map((value) => ({
            value,
            label: labels.units[value],
          }))}
          onChange={setUnit}
        />
      </div>
      <div className="fields nutrient-fields">
        {nutrientKeys.map((key) => (
          <label className="field" key={key}>
            {key === "kcal" ? t("caloriesInput") : `${t(key)} (g)`}
            <input
              inputMode="decimal"
              placeholder={t("unknown")}
              value={values[key]}
              onChange={(event) =>
                setValues({ ...values, [key]: event.target.value })
              }
            />
          </label>
        ))}
      </div>
      {typedNutrients && estimate !== null && estimate !== undefined && (
        <p className="callout muted">
          {t("macroMismatch", {
            estimate: displayNumber(estimate),
            kcal: displayNumber(typedNutrients.kcal),
          })}
        </p>
      )}
      <section className="subsection stack">
        <h3>{t("householdMeasurements")}</h3>
        {portions.map(([key, grams], index) => (
          <div className="fields portion-row" key={key}>
            <Select
              label={t("householdUnit")}
              value={key}
              options={[key, ...free].map((value) => ({
                value,
                label: labels.units[value],
              }))}
              onChange={(value) =>
                setPortions(
                  portions.map((row, at) =>
                    at === index ? ([value, row[1]] as const) : row,
                  ),
                )
              }
            />
            <label className="field">
              {t("equivalentAmount", { unit: labels.units[key] })} ({metric})
              <input
                inputMode="decimal"
                value={grams}
                onChange={(event) =>
                  setPortions(
                    portions.map((row, at) =>
                      at === index
                        ? ([row[0], event.target.value] as const)
                        : row,
                    ),
                  )
                }
              />
            </label>
            <button
              type="button"
              className="icon-button"
              aria-label={t("remove")}
              onClick={() =>
                setPortions(portions.filter((_, at) => at !== index))
              }
            >
              <Icon name="close" />
            </button>
          </div>
        ))}
        {free.length > 0 && (
          <button
            type="button"
            className="link-button"
            onClick={() => setPortions([...portions, [free[0], ""]])}
          >
            <Icon name="plus" />
            {t("addPortion")}
          </button>
        )}
      </section>
      <div className="fields">
        <Select
          label={t("source")}
          value={source.kind}
          options={sourceKinds.map((value) => ({
            value,
            label: labels.sources[value],
          }))}
          onChange={(kind) =>
            setSource(kind === source.kind ? source : { kind })
          }
        />
        <label className="field">
          {t("sourceDetails")}
          <input
            value={source.detail ?? ""}
            maxLength={240}
            onChange={(event) =>
              setSource({ ...source, detail: event.target.value })
            }
          />
        </label>
      </div>
    </FormFrame>
  );
}

type IngredientRow = { key: string; foodId: string; grams: string };

export function RecipeForm({
  food,
  foods,
  ai,
  offline,
  onSave,
  onCancel,
  remove,
}: {
  food?: Food;
  /** Every food, archived ones included. */
  foods: readonly Food[];
  ai: AiState;
  offline: boolean;
  /** The recipe and any ingredients the AI added that it uses. */
  onSave: (recipe: Food, added: Food[]) => void;
  onCancel: () => void;
  remove?: ReactNode;
}) {
  const { language, t } = useLanguage();
  const [name, setName] = useState(food?.name ?? "");
  const [nameEn, setNameEn] = useState(food?.nameEn ?? "");
  const [rows, setRows] = useState<IngredientRow[]>(() =>
    (food?.ingredients ?? []).map((item) => ({
      key: newId(),
      foodId: item.foodId,
      grams: String(item.grams),
    })),
  );
  const [grams, setGrams] = useState(food?.yield?.grams?.toString() ?? "");
  const [servings, setServings] = useState(
    food?.yield?.servings?.toString() ?? "",
  );
  const [added, setAdded] = useState<Food[]>([]);
  const [recipeText, setRecipeText] = useState("");
  const [working, setWorking] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<Message>();
  useUnsaved({ name, nameEn, rows, grams, servings, recipeText });
  const used = new Set(rows.map((row) => row.foodId));
  const choices = [...foods, ...added].filter(
    (item) =>
      item.type === "ingredient" && (!item.archived || used.has(item.id)),
  );
  const ingredients = rows.flatMap((row) => {
    const amount = parseAmount(row.grams);
    return row.foodId && amount !== null
      ? [{ foodId: row.foodId, grams: amount }]
      : [];
  });
  const made = {
    grams: parseAmount(grams) ?? undefined,
    servings: parseAmount(servings) ?? undefined,
  };
  const values = recipeValues(ingredients, choices, made);
  const preview: Food = {
    id: "",
    name,
    nameEn,
    type: "recipe",
    ...values,
    archived: false,
  };
  const serving = nutrientsFor(preview, 1, "serving");

  async function fromText() {
    setWorking(true);
    setError(undefined);
    try {
      const result = await requestRecipeFood(recipeText.trim(), language);
      const fresh: Food[] = [];
      const next = result.ingredients.flatMap((item) => {
        if (!(item.grams > 0)) return [];
        const existing = [...choices, ...fresh].find(
          (candidate) =>
            same(candidate.name, item.name) ||
            (candidate.nameEn !== "" && same(candidate.nameEn, item.name)),
        );
        const match = existing ?? {
          id: newId(),
          name: item.name.slice(0, 160),
          nameEn: language === "en" ? item.name.slice(0, 160) : "",
          type: "ingredient" as const,
          per: { amount: 100, unit: "g" as const },
          nutrients: Object.fromEntries(
            nutrientKeys.map((key) => {
              const value = item.nutrients[key];
              return [
                key,
                value === null
                  ? null
                  : Number(((value * 100) / item.grams).toFixed(3)),
              ];
            }),
          ) as Nutrients,
          portions: {},
          source: { kind: "ai" as const },
          archived: false,
        };
        if (!existing) fresh.push(match);
        return [{ key: newId(), foodId: match.id, grams: String(item.grams) }];
      });
      if (!next.length) throw new Error("No ingredients");
      setAdded([...added, ...fresh]);
      setRows(next);
      if (!name.trim()) setName(result.food.name);
      if (!nameEn.trim()) setNameEn(result.food.english);
      if (result.food.reference.unit === "g")
        setGrams(String(result.yieldAmount));
      setNotes(result.notes);
    } catch (cause) {
      setError(
        cause instanceof FirebaseError && cause.code === "functions/not-found"
          ? "recipeAiIncomplete"
          : aiErrorMessage(cause, "recipeAiError"),
      );
    } finally {
      setWorking(false);
    }
  }

  function save() {
    if (!name.trim() || !rows.length || ingredients.length !== rows.length) {
      setError("planItemsError");
      return;
    }
    if (
      (grams.trim() && made.grams === undefined) ||
      (servings.trim() && made.servings === undefined)
    ) {
      setError("recipeYieldError");
      return;
    }
    onSave(
      {
        id: food?.id ?? newId(),
        name: name.trim(),
        nameEn: nameEn.trim(),
        type: "recipe",
        ...values,
        source:
          food?.source ??
          (added.some((item) => used.has(item.id))
            ? { kind: "ai" }
            : { kind: "manual" }),
        ingredients,
        yield: made,
        archived: food?.archived ?? false,
        createdAt: food?.createdAt,
      },
      added.filter((item) => used.has(item.id)),
    );
  }

  return (
    <FormFrame
      error={error}
      busy={working}
      onSave={save}
      onCancel={onCancel}
      remove={remove}
    >
      <NameFields
        name={name}
        nameEn={nameEn}
        setName={setName}
        setNameEn={setNameEn}
      />
      <details className="subsection ai-recipe">
        <summary>
          <Icon name="sparkle" />
          {t("recipeAiFromText")}
        </summary>
        <div className="stack">
          <label className="field">
            {t("recipeAiInput")}
            <textarea
              value={recipeText}
              rows={6}
              maxLength={8000}
              placeholder={t("recipeAiExample")}
              onChange={(event) => setRecipeText(event.target.value)}
            />
          </label>
          <p className="muted">{t("recipeAiHelp")}</p>
          <button
            type="button"
            className="secondary"
            disabled={offline || ai === "setup" || !recipeText.trim()}
            onClick={() => void fromText()}
          >
            {t("recipeAiGenerate")}
          </button>
          {working && <output className="muted">{t("foodAiWorking")}</output>}
          {offline && <p className="muted">{t("recipeAiOffline")}</p>}
          <AiSetupNote ai={ai} error={error} />
          {notes && <p className="callout">{notes}</p>}
        </div>
      </details>
      <section className="subsection stack">
        <h3>{t("ingredients")}</h3>
        {rows.map((row, index) => (
          <div className="fields ingredient-row" key={row.key}>
            <FoodSelect
              label={t("ingredient")}
              value={row.foodId}
              foods={choices}
              onChange={(foodId) =>
                setRows(
                  rows.map((item, at) =>
                    at === index ? { ...item, foodId } : item,
                  ),
                )
              }
            />
            <label className="field">
              {t("grams")}
              <input
                inputMode="decimal"
                value={row.grams}
                onChange={(event) =>
                  setRows(
                    rows.map((item, at) =>
                      at === index
                        ? { ...item, grams: event.target.value }
                        : item,
                    ),
                  )
                }
              />
            </label>
            <button
              type="button"
              className="icon-button"
              aria-label={t("remove")}
              onClick={() => setRows(rows.filter((_, at) => at !== index))}
            >
              <Icon name="close" />
            </button>
            {added.some((item) => item.id === row.foodId) && (
              <small className="new-tag">{t("newIngredientTag")}</small>
            )}
          </div>
        ))}
        {rows.length < 30 && (
          <button
            type="button"
            className="link-button"
            onClick={() =>
              setRows([...rows, { key: newId(), foodId: "", grams: "" }])
            }
          >
            <Icon name="plus" />
            {t("addIngredient")}
          </button>
        )}
      </section>
      <div className="fields">
        <label className="field">
          {t("totalCookedWeight")}
          <input
            inputMode="decimal"
            placeholder={t("ifKnown")}
            value={grams}
            onChange={(event) => setGrams(event.target.value)}
          />
        </label>
        <label className="field">
          {t("totalServings")}
          <input
            inputMode="decimal"
            placeholder={t("ifKnown")}
            value={servings}
            onChange={(event) => setServings(event.target.value)}
          />
        </label>
      </div>
      {ingredients.length > 0 && (
        <output className="callout stack">
          <span>
            {t("wholeRecipe")} <Nutrition value={values.nutrients} />
          </span>
          {serving && (
            <span>
              {t("perServing")} · <Nutrition value={serving} />
            </span>
          )}
        </output>
      )}
    </FormFrame>
  );
}

type MealRow = { key: string; foodId: string; amount: string; unit: Unit };

export function MealForm({
  meal,
  foods,
  onSave,
  onCancel,
  remove,
}: {
  meal?: SavedMeal;
  /** Every food, archived ones included. */
  foods: readonly Food[];
  onSave: (meal: SavedMeal) => void;
  onCancel: () => void;
  remove?: ReactNode;
}) {
  const { labels, t } = useLanguage();
  const [name, setName] = useState(meal?.name ?? "");
  const [nameEn, setNameEn] = useState(meal?.nameEn ?? "");
  const [rows, setRows] = useState<MealRow[]>(() =>
    (meal?.items ?? []).map((item) => ({
      key: newId(),
      foodId: item.foodId,
      amount: String(item.amount),
      unit: item.unit,
    })),
  );
  const [error, setError] = useState<Message>();
  useUnsaved({ name, nameEn, rows });
  const used = new Set(rows.map((row) => row.foodId));
  const choices = foods.filter((item) => !item.archived || used.has(item.id));
  const resolved = rows.map((row) => {
    const food = choices.find((item) => item.id === row.foodId);
    const amount = parseAmount(row.amount);
    return {
      row,
      food,
      amount,
      nutrients:
        food && amount !== null ? nutrientsFor(food, amount, row.unit) : null,
    };
  });
  const ready = resolved.every((item) => item.nutrients);

  function update(index: number, change: Partial<MealRow>) {
    setRows(
      rows.map((row, at) => (at === index ? { ...row, ...change } : row)),
    );
  }

  function save() {
    if (!name.trim() || !rows.length || !ready) {
      setError("planItemsError");
      return;
    }
    onSave({
      id: meal?.id ?? newId(),
      name: name.trim(),
      nameEn: nameEn.trim(),
      items: resolved.map(({ row, amount }) => ({
        foodId: row.foodId,
        amount: amount ?? 0,
        unit: row.unit,
      })),
      createdAt: meal?.createdAt,
    });
  }

  return (
    <FormFrame error={error} onSave={save} onCancel={onCancel} remove={remove}>
      <NameFields
        name={name}
        nameEn={nameEn}
        setName={setName}
        setNameEn={setNameEn}
      />
      <section className="subsection stack">
        <h3>{t("planFoods")}</h3>
        {resolved.map(({ row, food }, index) => (
          <div className="fields meal-row" key={row.key}>
            <FoodSelect
              label={t("food")}
              value={row.foodId}
              foods={choices}
              onChange={(foodId) => {
                const next = choices.find((item) => item.id === foodId);
                const portion = next && defaultPortion(next);
                update(index, {
                  foodId,
                  ...(portion && {
                    amount: String(portion.amount),
                    unit: portion.unit,
                  }),
                });
              }}
            />
            <label className="field">
              {t("amount")}
              <input
                inputMode="decimal"
                value={row.amount}
                onChange={(event) =>
                  update(index, { amount: event.target.value })
                }
              />
            </label>
            <Select
              label={t("unit")}
              value={row.unit}
              options={(food ? unitsFor(food) : [row.unit]).map((value) => ({
                value,
                label: labels.units[value],
              }))}
              onChange={(unit) => update(index, { unit })}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={t("remove")}
              onClick={() => setRows(rows.filter((_, at) => at !== index))}
            >
              <Icon name="close" />
            </button>
          </div>
        ))}
        {rows.length < 30 && (
          <button
            type="button"
            className="link-button"
            onClick={() =>
              setRows([
                ...rows,
                { key: newId(), foodId: "", amount: "", unit: "g" },
              ])
            }
          >
            <Icon name="plus" />
            {t("addFood")}
          </button>
        )}
      </section>
      {rows.length > 0 && ready && (
        <output className="callout">
          <Nutrition
            value={sumNutrients(
              resolved.flatMap(({ nutrients }) =>
                nutrients ? [nutrients] : [],
              ),
            )}
          />
        </output>
      )}
    </FormFrame>
  );
}
