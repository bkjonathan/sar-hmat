"use client";

import { FirebaseError } from "firebase/app";
import { useEffect, useRef, useState } from "react";
import {
  aiErrorMessage,
  type RecipeBreakdown,
  requestRecipeFood,
} from "@/data/food-suggestions";
import type { PersonalFood } from "@/domain/journal";
import type { Display, Food } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { FoodEditor } from "./food-editor";
import { Macro } from "./food-fields";

type Estimate = RecipeBreakdown & { food: Food };

export function RecipeFood({
  display,
  offline,
  ai,
  onSave,
}: {
  display: Display;
  offline: boolean;
  ai: "ready" | "setup" | "unknown";
  onSave: (food: PersonalFood) => void;
}) {
  const { language, t } = useLanguage();
  const [recipe, setRecipe] = useState("");
  const [estimate, setEstimate] = useState<Estimate>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<Message>();
  const resultHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (estimate) resultHeading.current?.focus();
  }, [estimate]);

  async function generate() {
    const text = recipe.trim();
    if (!text || working || offline || ai === "setup") return;
    setError(undefined);
    setWorking(true);
    try {
      const { food, ...breakdown } = await requestRecipeFood(text, language);
      const { gramsPerMl, ...values } = food;
      setEstimate({
        ...breakdown,
        food: {
          ...values,
          id: "",
          aliases: [],
          recipeFromText: true,
          revision: "",
          source: { kind: "estimate", detail: "recipe-ai" },
          ...(gramsPerMl === null ? {} : { gramsPerMl }),
        },
      });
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

  return (
    <div className="recipe-food stack">
      <a className="back-link" href="#foods">
        {t("backToFoods")}
      </a>
      {estimate ? (
        <section
          className="settings-card stack"
          aria-labelledby="recipe-estimate"
        >
          <h2 id="recipe-estimate" ref={resultHeading} tabIndex={-1}>
            {t("recipeAiReviewTitle")}
          </h2>
          <p className="muted">{t("foodAiReview")}</p>
          <p className="callout">{estimate.notes}</p>
          <h3>{t("ingredients")}</h3>
          <ul>
            {estimate.ingredients.map((row, index) => (
              <li key={`${index}-${row.name}`}>
                {row.name} · {row.grams} g ·{" "}
                <Macro value={row.nutrients} display={display} />
              </li>
            ))}
          </ul>
          <p>
            {t("wholeRecipe")} {estimate.yieldAmount}{" "}
            {estimate.food.reference.unit} ·{" "}
            <Macro value={estimate.batch} display={display} />
          </p>
          <FoodEditor
            food={estimate.food}
            display={display}
            onCancel={() => setEstimate(undefined)}
            cancelLabel="editRecipe"
            onSave={onSave}
          />
        </section>
      ) : (
        <form
          className="settings-card stack"
          onSubmit={(event) => {
            event.preventDefault();
            void generate();
          }}
        >
          <label className="field">
            {t("recipeAiInput")}
            <textarea
              value={recipe}
              rows={8}
              maxLength={8000}
              required
              disabled={working}
              aria-describedby="recipe-ai-help"
              placeholder={t("recipeAiExample")}
              onChange={(event) => {
                setRecipe(event.target.value);
                setError(undefined);
              }}
            />
          </label>
          <p id="recipe-ai-help" className="muted">
            {t("recipeAiHelp")}
          </p>
          <p className="muted">{t("recipeAiSharing")}</p>
          <button
            type="submit"
            className="primary"
            disabled={working || offline || ai === "setup" || !recipe.trim()}
          >
            {t("recipeAiGenerate")}
          </button>
          {working && <output>{t("foodAiWorking")}</output>}
          {offline && <p className="muted">{t("recipeAiOffline")}</p>}
          {!offline && (ai === "setup" || error === "aiSetupRequired") && (
            <p className="muted">
              {t("aiSetupRequired")}{" "}
              <a href="#settings">{t("openAiSettings")}</a>
            </p>
          )}
          {error && error !== "aiSetupRequired" && (
            <p className="error" role="alert">
              {t(error)}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
