import { useState } from "react";
import { callFunction } from "@/data/call-function";
import type { Nutrients } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";

export type UsdaFood = Nutrients & { fdcId: number; description: string };
export function UsdaSearch({
  onSelect,
  offline,
}: {
  onSelect: (food: UsdaFood) => void;
  offline: boolean;
}) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UsdaFood[]>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function search() {
    if (busy || !query.trim() || offline) return;
    setBusy(true);
    setFailed(false);
    setResults(undefined);
    try {
      setResults(
        await callFunction<{ query: string }, UsdaFood[]>(
          "searchUsdaFoods",
          { query: query.trim() },
          18000,
        ),
      );
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="subsection stack">
      <label className="field">
        {t("usdaQuery")}
        <input
          type="search"
          maxLength={160}
          disabled={busy}
          value={query}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void search();
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setResults(undefined);
            setFailed(false);
          }}
        />
      </label>
      <button
        type="button"
        className="secondary"
        disabled={busy || offline || !query.trim()}
        onClick={() => void search()}
      >
        {t("usdaSearch")}
      </button>
      {busy && <output>{t("searching")}</output>}
      {offline && <p>{t("usdaOffline")}</p>}
      {failed && <p role="alert">{t("usdaFailed")}</p>}
      {results?.length === 0 && <output>{t("noFoodMatches")}</output>}
      {results && (
        <ul className="item-list">
          {results.map((food) => (
            <li key={food.fdcId}>
              <button
                type="button"
                className="list-button"
                onClick={() => {
                  onSelect(food);
                  setResults(undefined);
                }}
              >
                {food.description} · FDC {food.fdcId}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
