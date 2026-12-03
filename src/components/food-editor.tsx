"use client";

import { FirebaseError } from "firebase/app";
import { useState } from "react";
import { aiErrorMessage, requestFoodSuggestion } from "@/data/food-suggestions";
import { starterFoods } from "@/domain/catalogue";
import type { PersonalFood } from "@/domain/journal";
import {
  calculate,
  type Display,
  type Equivalents,
  extraNutrients,
  type Food,
  householdUnits,
  type Nutrients,
  nutrientKeys,
  type Preparation,
  parseAmount,
  type Quantity,
  roundedNutrients,
  type Source,
  type Unit,
} from "@/domain/nutrition";
import { sourceDetailText } from "@/i18n/labels";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { Macro, QuantityFields, quantity } from "./food-fields";
import { Select } from "./ui";
import { type UsdaFood, UsdaSearch } from "./usda-search";

const metricUnits = ["g", "kg", "ml", "l"] as const;
export function FoodEditor({
  food,
  personal,
  display,
  suggestions,
  onAiSettings,
  onSave: initialSave,
  onRestore: initialRestore,
  onCancel,
  cancelLabel = "cancel",
}: {
  food?: Food;
  personal?: PersonalFood;
  display: Display;
  // "setup" means this account has neither its own Gemini key nor PIN access.
  suggestions?: "online" | "offline" | "setup";
  onAiSettings?: () => void;
  onSave: (food: PersonalFood) => void;
  onRestore?: () => void;
  onCancel: () => void;
  cancelLabel?: Message;
}) {
  const {
    labels: {
      preparations: preparationLabels,
      sources: sourceLabels,
      units: unitLabels,
    },
    t,
  } = useLanguage();
  // The write callback captures the Firestore revision that supplied this draft.
  // Keep it when a listener refreshes the parent while the editor is open.
  const [{ onSave, onRestore }] = useState(() => ({
    onSave: initialSave,
    onRestore: initialRestore,
  }));
  const [usda, setUsda] = useState<UsdaFood>();
  const [name, setName] = useState(food?.name ?? "");
  const [english, setEnglish] = useState(food?.english ?? "");
  const [prep, setPrep] = useState<Preparation>(
    food?.preparation ?? "packaged",
  );
  const [amount, setAmount] = useState(String(food?.reference.amount ?? 100));
  const [unit, setUnit] = useState<Unit>(food?.reference.unit ?? "g");
  const [kcal, setKcal] = useState(food?.nutrients.kcal?.toString() ?? "");
  const [protein, setProtein] = useState(
    food?.nutrients.protein?.toString() ?? "",
  );
  const [extra, setExtra] = useState(() => extraInputs(food?.nutrients));
  const [kind, setKind] = useState<Source["kind"]>(
    food?.source.kind ?? "label",
  );
  const [detail, setDetail] = useState(
    food ? sourceDetailText(food.source, t) : "",
  );
  const [portions, setPortions] = useState<Equivalents>(food?.portions ?? {});
  const [portionUnit, setPortionUnit] =
    useState<(typeof householdUnits)[number]>("cup");
  const [portionInput, setPortionInput] = useState(
    food?.portions.cup?.amount.toString() ?? "",
  );
  const [equivalent, setEquivalent] = useState<Unit>(
    food?.portions.cup?.unit ?? "g",
  );
  const [density, setDensity] = useState(food?.gramsPerMl?.toString() ?? "");
  const [error, setError] = useState<Message>();
  const [restore, setRestore] = useState(false);
  const [basisReviewed, setBasisReviewed] = useState(false);
  const [suggestion, setSuggestion] = useState<
    "pending" | "ready" | "notFound" | "error"
  >();
  const [suggestionError, setSuggestionError] = useState<Message>();
  const suggesting = suggestion === "pending";

  const builtIn = starterFoods.find((item) => item.id === food?.id);
  const reference = quantity(amount, unit);
  const numbers = {
    kcal: parseAmount(kcal, true),
    protein: parseAmount(protein, true),
    carbs: parseAmount(extra.carbs, true),
    fat: parseAmount(extra.fat, true),
    fiber: parseAmount(extra.fiber, true),
  };
  const gramsPerMl = parseAmount(density);
  const baseline = food
    ? { ...food, portions, gramsPerMl: gramsPerMl ?? undefined }
    : undefined;
  const converted =
    baseline && reference ? calculate(baseline, reference) : null;
  const changedBasis =
    food &&
    reference &&
    (food.reference.unit !== unit ||
      food.reference.amount !== reference.amount);
  const draft = reference ? makeFood(reference) : null;
  const existing = Boolean(food?.id);
  const example = food && existing ? examplePortion(food, portions) : reference;
  const after = draft && example ? calculate(draft, example) : null;
  const before = food && existing && example ? calculate(food, example) : null;

  function makeFood(basis: Quantity): Food {
    const text = detail.trim();
    const sourceDetail =
      text === t("recipeAiSource")
        ? "recipe-ai"
        : text === t("foodAiSource")
          ? "food-ai"
          : text || kind;
    return {
      id: food?.id ?? "",
      catalog: builtIn ? "starter" : "personal",
      name: name.trim(),
      english: english.trim(),
      aliases: food?.aliases ?? [],
      ...(food?.recipeFromText && { recipeFromText: true }),
      preparation: prep,
      reference: basis,
      nutrients: roundedNutrients(numbers),
      source:
        kind === "composition" && usda
          ? {
              kind,
              detail: sourceDetail,
              url: `https://fdc.nal.usda.gov/food-details/${usda.fdcId}/nutrients`,
            }
          : kind === food?.source.kind && sourceDetail === food.source.detail
            ? food.source
            : { kind, detail: sourceDetail },
      portions,
      revision: food?.revision ?? "",
      ...(gramsPerMl === null ? {} : { gramsPerMl }),
    };
  }

  function selectPortion(selected: (typeof householdUnits)[number]) {
    setPortionUnit(selected);
    setPortionInput(portions[selected]?.amount.toString() ?? "");
    setEquivalent(portions[selected]?.unit ?? "g");
  }

  function updatePortion() {
    const definition = quantity(portionInput, equivalent);
    if (!definition) {
      setError("equivalentError");
      return;
    }
    setPortions({ ...portions, [portionUnit]: definition });
    setError(undefined);
  }

  async function fillFromName() {
    setSuggestion("pending");
    try {
      const result = await requestFoodSuggestion(name.trim());
      const selected =
        householdUnits.find((key) => result.portions[key]) ?? "cup";
      const portion = result.portions[selected];

      setName(result.name);
      setEnglish(result.english);
      setPrep(result.preparation);
      setAmount(String(result.reference.amount));
      setUnit(result.reference.unit);
      setKcal(result.nutrients.kcal?.toString() ?? "");
      setProtein(result.nutrients.protein?.toString() ?? "");
      setExtra(extraInputs(result.nutrients));
      setKind("estimate");
      setDetail(t("foodAiSource"));
      setPortions(result.portions);
      setPortionUnit(selected);
      setPortionInput(portion?.amount.toString() ?? "");
      setEquivalent(portion?.unit ?? "g");
      setDensity(result.gramsPerMl?.toString() ?? "");
      setError(undefined);
      setSuggestion("ready");
    } catch (error) {
      const notFound =
        error instanceof FirebaseError && error.code === "functions/not-found";
      setSuggestionError(aiErrorMessage(error, "foodAiError"));
      setSuggestion(notFound ? "notFound" : "error");
    }
  }

  function importUsda(result: UsdaFood) {
    setUsda(result);
    const title = result.description.slice(0, 160);
    setName((current) =>
      current && current !== usda?.description.slice(0, 160) ? current : title,
    );
    setEnglish(title);
    setAmount("100");
    setUnit("g");
    setKcal(result.kcal?.toString() ?? "");
    setProtein(result.protein?.toString() ?? "");
    setExtra(extraInputs(result));
    setPortions({});
    setDensity("");
    setPortionInput("");
    setPrep(
      /\b(raw|uncooked)\b/i.test(title)
        ? "raw"
        : /\b(cooked|boiled|roasted|fried|baked)\b/i.test(title)
          ? "cooked"
          : "packaged",
    );
    setDetail(`USDA FoodData Central · FDC ${result.fdcId}`);
    setError(undefined);
    setSuggestion(undefined);
  }

  function save() {
    if (
      !draft ||
      !draft.name ||
      (kcal.trim() && numbers.kcal === null) ||
      (protein.trim() && numbers.protein === null) ||
      extraNutrients.some(
        (key) => extra[key].trim() && numbers[key] === null,
      ) ||
      (density.trim() && gramsPerMl === null)
    ) {
      setError("foodValuesError");
      return;
    }
    if (
      kind === "composition" &&
      usda &&
      (unit !== "g" ||
        reference?.amount !== 100 ||
        nutrientKeys.some((key) => numbers[key] !== (usda[key] ?? null)))
    ) {
      setError("sourceError");
      return;
    }
    if (changedBasis && !basisReviewed) {
      setError("changedBasisError");
      return;
    }
    if (kind === "composition" && food && prep !== food.preparation) {
      setError("preparationError");
      return;
    }
    if (
      kind === "composition" &&
      food &&
      (!converted ||
        nutrientKeys.some(
          (key) => (converted.nutrients[key] ?? null) !== numbers[key],
        ))
    ) {
      setError("sourceError");
      return;
    }
    onSave({
      ...draft,
      id: draft.id || crypto.randomUUID(),
      revision: crypto.randomUUID(),
    });
  }

  return (
    <fieldset className="stack food-editor-fields" disabled={suggesting}>
      <div className="fields">
        <label className="field">
          {t("foodName")}
          <input
            value={name}
            maxLength={160}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="field">
          {t("englishName")}
          <input
            value={english}
            maxLength={160}
            onChange={(event) => setEnglish(event.target.value)}
          />
        </label>
      </div>
      {suggestions && (
        <>
          <button
            type="button"
            className="secondary"
            disabled={!name.trim() || suggestions !== "online"}
            onClick={() => void fillFromName()}
          >
            {t("foodAiFill")}
          </button>
          {suggesting && (
            <output className="muted">{t("foodAiWorking")}</output>
          )}
          {suggestion === "ready" && (
            <output className="muted">{t("foodAiReview")}</output>
          )}
          {suggestions === "offline" && (
            <p className="muted">{t("foodAiOffline")}</p>
          )}
          {(suggestions === "setup" ||
            (suggestion === "error" &&
              suggestionError === "aiSetupRequired")) && (
            <p className="muted">
              {t("aiSetupRequired")}{" "}
              {onAiSettings && (
                <button
                  type="button"
                  className="link-button"
                  onClick={onAiSettings}
                >
                  {t("openAiSettings")}
                </button>
              )}
            </p>
          )}
          {(suggestion === "error" || suggestion === "notFound") &&
            suggestionError !== "aiSetupRequired" && (
              <p className="error" role="alert">
                {t(
                  suggestion === "notFound"
                    ? "foodAiNotFound"
                    : (suggestionError ?? "foodAiError"),
                )}
              </p>
            )}
        </>
      )}
      <Select
        label={t("preparation")}
        value={prep}
        options={Object.entries(preparationLabels).map(([value, label]) => ({
          value: value as Preparation,
          label,
        }))}
        onChange={setPrep}
      />
      <QuantityFields
        value={amount}
        unit={unit}
        onChange={(value) => {
          setAmount(value);
          setBasisReviewed(false);
        }}
        onUnit={(value) => {
          setUnit(value);
          setBasisReviewed(false);
        }}
        label={t("referenceAmount")}
      />
      {changedBasis && (
        <div className="actions">
          <button
            type="button"
            className="secondary"
            disabled={!converted}
            onClick={() => {
              setKcal(converted?.nutrients.kcal?.toString() ?? "");
              setProtein(converted?.nutrients.protein?.toString() ?? "");
              setExtra(extraInputs(converted?.nutrients));
              setBasisReviewed(true);
              setError(undefined);
            }}
          >
            {t("convertValues")}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setKcal("");
              setProtein("");
              setExtra(extraInputs());
              setKind(kind === "estimate" ? "estimate" : "label");
              setDetail("");
              setBasisReviewed(true);
              setError(undefined);
            }}
          >
            {t("enterNewLabelValues")}
          </button>
        </div>
      )}
      <div className="fields">
        <label className="field">
          {t("caloriesInput")}
          <input
            inputMode="decimal"
            placeholder={t("unknown")}
            value={kcal}
            onChange={(event) => setKcal(event.target.value)}
          />
        </label>
        <label className="field">
          {t("proteinInput")}
          <input
            inputMode="decimal"
            placeholder={t("unknown")}
            value={protein}
            onChange={(event) => setProtein(event.target.value)}
          />
        </label>
      </div>
      <div className="fields">
        {extraNutrients.map((key) => (
          <label className="field" key={key}>
            {t(key)} (g)
            <input
              inputMode="decimal"
              placeholder={t("unknown")}
              value={extra[key]}
              onChange={(event) =>
                setExtra({ ...extra, [key]: event.target.value })
              }
            />
          </label>
        ))}
      </div>
      <div className="fields">
        <Select
          label={t("source")}
          value={kind}
          options={Object.entries(sourceLabels)
            .filter(
              ([value]) =>
                value === "estimate" ||
                value === "label" ||
                (!food && value === "composition") ||
                value === food?.source.kind,
            )
            .map(([value, label]) => ({
              value: value as Source["kind"],
              label,
            }))}
          onChange={(next) => {
            setKind(next);
            setUsda(undefined);
            setDetail("");
          }}
        />
        <label className="field">
          {t("sourceDetails")}
          <input
            value={detail}
            maxLength={240}
            onChange={(event) => setDetail(event.target.value)}
          />
        </label>
      </div>
      {!food && kind === "composition" && (
        <UsdaSearch
          offline={suggestions === "offline" || !navigator.onLine}
          onSelect={importUsda}
        />
      )}
      <div className="subsection stack">
        <h3>{t("householdMeasurements")}</h3>
        <p className="muted">{t("standardConversions")}</p>
        <Select
          label={t("householdUnit")}
          value={portionUnit}
          options={householdUnits.map((value) => ({
            value,
            label: unitLabels[value],
          }))}
          onChange={selectPortion}
        />
        <QuantityFields
          label={t("equivalentAmount", { unit: unitLabels[portionUnit] })}
          value={portionInput}
          unit={equivalent}
          choices={metricUnits}
          onChange={setPortionInput}
          onUnit={setEquivalent}
        />
        <div className="actions">
          <button className="secondary" type="button" onClick={updatePortion}>
            {t("addConversion")}
          </button>
          {portions[portionUnit] && (
            <button
              className="secondary"
              type="button"
              onClick={() => {
                const next = { ...portions };
                delete next[portionUnit];
                setPortions(next);
                setPortionInput("");
              }}
            >
              {t("removeConversion")}
            </button>
          )}
        </div>
        {Object.entries(portions).map(([key, value]) => (
          <p key={key}>
            1 {unitLabels[key as Unit]} = {value.amount}{" "}
            {unitLabels[value.unit]}
          </p>
        ))}
        <label className="field">
          {t("gramsPerMl")}
          <input
            inputMode="decimal"
            placeholder={t("ifKnown")}
            value={density}
            onChange={(event) => setDensity(event.target.value)}
          />
        </label>
      </div>
      {builtIn && (
        <p className="muted">
          {t("original")} {builtIn.reference.amount}{" "}
          {unitLabels[builtIn.reference.unit]} ·{" "}
          <Macro value={builtIn.nutrients} display={display} />
        </p>
      )}
      {example && (before || after) && (
        <div className="callout">
          <strong>
            {example.amount} {unitLabels[example.unit]}
          </strong>
          {before && (
            <p>
              {t("previous")}{" "}
              <Macro value={before.nutrients} display={display} />
            </p>
          )}
          {after && (
            <p>
              {(!food || existing) && `${t("edited")} `}
              <Macro value={after.nutrients} display={display} />
            </p>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
      {restore && <output>{t("restoreFoodPrompt")}</output>}
      <div className="actions">
        {restore ? (
          <>
            <button className="primary" type="button" onClick={onRestore}>
              {t("useOriginalValues")}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setRestore(false)}
            >
              {t("cancel")}
            </button>
          </>
        ) : (
          <>
            <button className="primary" type="button" onClick={save}>
              {t("save")}
            </button>
            <button className="secondary" type="button" onClick={onCancel}>
              {t(cancelLabel)}
            </button>
            {builtIn && personal && onRestore && (
              <button
                className="secondary"
                type="button"
                onClick={() => setRestore(true)}
              >
                {t("restoreDefaults")}
              </button>
            )}
          </>
        )}
      </div>
    </fieldset>
  );
}

function examplePortion(food: Food, portions: Equivalents): Quantity {
  const unit = householdUnits.find(
    (key) => portions[key] || food.portions[key],
  );
  return unit ? { amount: 1, unit } : food.reference;
}

function extraInputs(nutrients?: Nutrients) {
  return {
    carbs: nutrients?.carbs?.toString() ?? "",
    fat: nutrients?.fat?.toString() ?? "",
    fiber: nutrients?.fiber?.toString() ?? "",
  };
}
