"use client";

import { type ReactNode, useId, useState } from "react";
import { searchFoods } from "@/domain/catalogue";
import {
  type Display,
  displayNumber,
  extraNutrients,
  type Food,
  type Nutrients,
  parseAmount,
  type Quantity,
  type Unit,
  units,
} from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import { messages } from "@/i18n/messages";
import { Icon, Select } from "./ui";

export function foodCategory(food: Food) {
  if (food.source.kind === "recipe") return "recipe";
  if (
    food.recipeFromText ||
    (food.source.kind === "estimate" &&
      Object.values(messages.recipeAiSource).some(
        (detail) => detail === food.source.detail,
      ))
  )
    return "aiFromText";
  return "ingredient";
}

export function FoodSearch({
  foods,
  onSelect,
  recent = [],
  offline = false,
  showBurmeseName = false,
  actions,
}: {
  foods: readonly Food[];
  onSelect: (food: Food) => void;
  recent?: readonly Food[];
  offline?: boolean;
  showBurmeseName?: boolean;
  /** Controls shown beside the search box, such as sorting. */
  actions?: ReactNode;
}) {
  const {
    foodName,
    language,
    labels: { preparations },
    t,
  } = useLanguage();
  const listId = useId();
  const [query, setQuery] = useState("");
  const matches =
    query.trim() || !recent.length ? searchFoods(foods, query) : recent;
  return (
    <div className="food-search stack">
      <div className="search-row">
        <label className="field search-field">
          <span className="visually-hidden">{t("searchFoods")}</span>
          <span className="input-icon">
            <Icon name="search" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchExample")}
            />
          </span>
        </label>
        {actions}
      </div>
      {!query && recent.length > 0 && (
        <p className="muted">{t("recentFoods")}</p>
      )}
      {matches.length === 0 && (
        <output className="muted">
          {offline ? t("noFoodOffline") : t("noFoodMatches")}
        </output>
      )}
      <ul className="item-list food-results">
        {matches.map((food) => {
          const category = foodCategory(food);
          return (
            <li key={food.id}>
              <button
                className="list-button food-result"
                aria-labelledby={`${listId}-${food.id}`}
                type="button"
                onClick={() => onSelect(food)}
              >
                <span
                  className="food-result-icon"
                  data-preparation={food.preparation}
                >
                  <Icon
                    name={
                      food.preparation === "cooked"
                        ? "bowl"
                        : food.preparation === "raw"
                          ? "seed"
                          : "box"
                    }
                  />
                </span>
                <span className="food-result-copy" id={`${listId}-${food.id}`}>
                  <strong>{foodName(food)}</strong>
                  <span>
                    {category === "ingredient"
                      ? preparations[food.preparation]
                      : t(category)}
                    {language === "my" && food.english && (
                      <>
                        {" "}
                        · <span lang="en">{food.english}</span>
                      </>
                    )}
                    {language === "en" &&
                      showBurmeseName &&
                      food.english &&
                      food.name !== food.english && (
                        <>
                          {" "}
                          · <span lang="my">{food.name}</span>
                        </>
                      )}
                  </span>
                </span>
                <Icon name="chevron" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function QuantityFields({
  value,
  unit,
  onChange,
  onUnit,
  choices = units,
  label,
}: {
  value: string;
  unit: Unit;
  onChange: (value: string) => void;
  onUnit: (unit: Unit) => void;
  choices?: readonly Unit[];
  label?: string;
}) {
  const {
    labels: { units: unitLabels },
    t,
  } = useLanguage();
  return (
    <div className="fields">
      <label className="field">
        {label ?? t("amount")}
        <input
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <Select
        label={t("unit")}
        value={unit}
        options={choices.map((choice) => ({
          value: choice,
          label: unitLabels[choice],
        }))}
        onChange={onUnit}
      />
    </div>
  );
}

export function quantity(value: string, unit: Unit): Quantity | null {
  const amount = parseAmount(value);
  return amount === null ? null : { amount, unit };
}

export function Macro({
  value,
  display,
}: {
  value: Nutrients;
  display: Display;
}) {
  const { t } = useLanguage();
  return (
    <span className="macro">
      {displayNumber(value.kcal, display.kcal)} kcal ·{" "}
      {displayNumber(value.protein, display.protein)} {t("gramsProtein")}
      {extraNutrients.map((key) =>
        value[key] == null ? null : (
          <span key={key}>
            {" "}
            · {displayNumber(value[key], 1)} g {t(key)}
          </span>
        ),
      )}
    </span>
  );
}
