"use client";

import type { User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import { useJournalStore } from "@/data/journal-store";
import { preparationKey } from "@/data/offline";
import {
  currentFoods,
  diaryDateLabel,
  goalOn,
  localDate,
  preferences,
} from "@/domain/journal";
import { calculate } from "@/domain/nutrition";
import { currentPortion } from "@/domain/plans";
import { storedLanguage, useLanguage } from "@/i18n/language";
import { AccountTools } from "./account-tools";
import { Diary, Totals } from "./diary";
import { FoodEditor } from "./food-editor";
import { Macro } from "./food-fields";
import { FoodLibrary, type LibraryTab } from "./food-library";
import { History } from "./history";
import { type LogDraft, Logger } from "./logger";
import { MenuConsent } from "./menu-consent";
import { type PlanDraft, PlanEditor } from "./plan-editor";
import { InstallButton, usePwa } from "./pwa";
import { RecipeFood } from "./recipe-food";
import { Settings } from "./settings";
import { Brand, Icon, Panel } from "./ui";
import { PlanningSettings, WeeklyMenu } from "./weekly-menu";

const navigation = ["today", "foods", "history", "week", "settings"] as const;
const recipeFoodView = "recipe-to-food";
type View = (typeof navigation)[number] | typeof recipeFoodView;

export function Journal({
  database,
  user,
  trusted,
  persistent,
  onSignOut,
}: {
  database: Firestore;
  user: User;
  trusted: boolean;
  persistent: boolean;
  onSignOut: () => Promise<void>;
}) {
  const { foodName, language, setLanguage, labels, t } = useLanguage();
  const [view, setView] = useState<View>("today");
  const [tab, setTab] = useState<LibraryTab>("ingredients");
  const [creating, setCreating] = useState(false);
  const [choosingMeal, setChoosingMeal] = useState(false);
  const [ticket, setTicket] = useState<string>();
  const [draft, setDraft] = useState<LogDraft>();
  const [paused, setPaused] = useState<View>();
  const [today, setToday] = useState("");
  const [history, setHistory] = useState("");
  const [addingFood, setAddingFood] = useState(false);
  const [foodPanel, setFoodPanel] = useState<{
    id: string;
    mode?: "edit" | "archive";
  }>();
  const [plan, setPlan] = useState<PlanDraft>();
  const [calculation, setCalculation] = useState(false);
  const [initialFood, setInitialFood] = useState<string>();
  const [offline, setOffline] = useState(false);
  const store = useJournalStore(
    database,
    user.uid,
    persistent,
    view === "history" ? history || today : today,
  );
  const { shell } = usePwa();
  const [prepared, setPrepared] = useState(false);
  const { data, error, save } = store;
  const [signOutError, setSignOutError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const date = view === "history" ? history || today : today;
  const diaryView = view === "today" || view === "history";
  const activeTab = view === recipeFoodView ? "foods" : view;
  const entries = data.entries.filter((item) => item.date === date);
  const foods = currentFoods(data.foods, data.recipes);
  const display = preferences(data);
  const migratedLanguage = useRef(false);
  useEffect(() => {
    if (display.language) {
      setLanguage(display.language);
    }
  }, [display.language, setLanguage]);
  useEffect(() => {
    if (!store.loaded || store.fromCache || migratedLanguage.current) return;
    migratedLanguage.current = true;
    const preferred = storedLanguage();
    if (!display.language && preferred)
      save([
        {
          collection: "preferences",
          id: "display",
          value: { ...display, id: "display", language: preferred },
        },
      ]);
  }, [display, save, store.loaded, store.fromCache]);
  const defaultMeal = display.hideBreakfast ? "lunch" : "breakfast";
  const details = foods.find((food) => food.id === foodPanel?.id);
  const recipeDetails = data.recipes.find((item) => item.id === foodPanel?.id);
  const serving =
    recipeDetails &&
    details &&
    calculate(details, {
      amount: recipeDetails.yield.method === "servings" ? 1 : 100,
      unit: details.reference.unit,
    });
  const personalDetails = data.foods.find((item) => item.id === foodPanel?.id);
  const recent = [
    ...new Set(
      [...data.entries]
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .map((item) => item.food.id),
    ),
  ]
    .flatMap((id) => foods.filter((food) => food.id === id))
    .slice(0, 6);

  useEffect(() => {
    const readLocation = () => {
      const [name, detail] = window.location.hash.slice(1).split("/");
      if (name === "main-content") return;
      setFoodPanel(undefined);
      setPlan(undefined);
      setCreating(false);
      setChoosingMeal(false);
      setAddingFood(false);
      setTab(
        name === "foods" && (detail === "recipes" || detail === "meals")
          ? detail
          : "ingredients",
      );
      setTicket(name === "connect-menu" ? detail : undefined);
      setCalculation(name === "calculations");
      setInitialFood(name === "calculations" ? detail : undefined);
      if (name === "history") {
        const selected =
          detail && /^\d{4}-\d{2}-\d{2}$/.test(detail)
            ? new Date(`${detail}T12:00:00`)
            : undefined;
        setHistory(
          selected &&
            Number.isFinite(selected.getTime()) &&
            localDate(selected) === detail
            ? detail
            : "",
        );
      }
      setView(
        name === "connect-menu"
          ? "week"
          : name === "calculations"
            ? "settings"
            : name === recipeFoodView
              ? recipeFoodView
              : (navigation.find((item) => item === name) ?? "today"),
      );
    };
    const readDate = () => setToday(localDate());
    const readConnection = () => setOffline(!navigator.onLine);
    readLocation();
    readDate();
    readConnection();
    const clock = window.setInterval(readDate, 30_000);
    window.addEventListener("focus", readDate);
    window.addEventListener("hashchange", readLocation);
    window.addEventListener("online", readConnection);
    window.addEventListener("offline", readConnection);
    return () => {
      window.clearInterval(clock);
      window.removeEventListener("focus", readDate);
      window.removeEventListener("hashchange", readLocation);
      window.removeEventListener("online", readConnection);
      window.removeEventListener("offline", readConnection);
    };
  }, []);

  useEffect(() => {
    if (!persistent) return;
    try {
      const key = preparationKey(user.uid);
      if (store.loaded && !store.fromCache) localStorage.setItem(key, "yes");
      setPrepared(localStorage.getItem(key) === "yes");
    } catch {
      setPrepared(false);
    }
  }, [persistent, store.fromCache, store.loaded, user.uid]);

  function clearDraft() {
    setDraft(undefined);
    setPaused(undefined);
  }

  function selectHistoryDate(selected: string) {
    setHistory(selected);
    window.history.replaceState(
      null,
      "",
      selected ? `#history/${selected}` : "#history",
    );
  }

  function stepHistoryDate(days: number) {
    const selected = new Date(`${date}T12:00:00`);
    selected.setDate(selected.getDate() + days);
    selectHistoryDate(localDate(selected));
  }

  async function exit() {
    if (store.pending || store.failed || store.checkingRecovery) return;
    setSignOutError(false);
    setSigningOut(true);
    try {
      await store.finishPending();
      await onSignOut();
    } catch {
      setSigningOut(false);
      setSignOutError(true);
    }
  }

  const syncMessage = store.pending
    ? persistent && store.savedLocally
      ? "savedLocally"
      : persistent
        ? "savingLocally"
        : "syncPending"
    : error
      ? "diaryUnavailable"
      : !store.loaded
        ? "diaryLoading"
        : store.fromCache || offline
          ? "offlineDiary"
          : store.failed
            ? "syncFailed"
            : store.checkingRecovery
              ? "checkingSync"
              : "synced";

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        {t("skipToContent")}
      </a>
      <aside className="rail">
        <Brand />
        <nav aria-label={t("navigation")} data-active={activeTab}>
          {navigation.map((name) => (
            <a
              key={name}
              href={`#${name}`}
              aria-current={
                activeTab === name
                  ? view === name
                    ? "page"
                    : "location"
                  : undefined
              }
              onClick={() => window.scrollTo(0, 0)}
            >
              <Icon name={name} />
              <span>{t(name === "settings" ? "settingsTab" : name)}</span>
            </a>
          ))}
        </nav>
      </aside>
      <main id="main-content" className="main-content" tabIndex={-1}>
        <header className="page-heading" data-view={view}>
          <div className="page-heading-copy">
            {diaryView && date && (
              <p className="page-date">
                <Icon name="history" />
                {diaryDateLabel(date, language)}
              </p>
            )}
            <h1>{t(view === recipeFoodView ? "recipeToFood" : view)}</h1>
            <output
              className="sync-status"
              data-state={
                syncMessage === "synced"
                  ? "synced"
                  : syncMessage === "diaryUnavailable" ||
                      syncMessage === "syncFailed"
                    ? "error"
                    : "waiting"
              }
            >
              {t(syncMessage)}
            </output>
          </div>
          <div className="page-tools actions">
            {diaryView && (
              <button
                className="primary page-add"
                type="button"
                onClick={() => {
                  setPaused(undefined);
                  setDraft({ date, meal: defaultMeal });
                }}
              >
                <Icon name="plus" />
                {t("logFood")}
              </button>
            )}
            {diaryView && data.meals.length > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => setChoosingMeal(true)}
              >
                {t("logSavedMeal")}
              </button>
            )}
            {(view === "today" || view === "foods") && (
              <button
                type="button"
                className="secondary"
                onClick={() => setCreating(true)}
              >
                <Icon name="plus" />
                {t("createNew")}
              </button>
            )}
          </div>
        </header>
        {view === "week" && (
          <WeeklyMenu
            key={user.uid}
            database={database}
            uid={user.uid}
            offline={offline}
            templates={data}
            onLog={(date, meal, item) => {
              if (item.kind === "meal") {
                const record = data.meals.find((m) => m.id === item.templateId);
                if (record) {
                  setPlan({ kind: "log", record, date, meal });
                  return;
                }
              }
              const food =
                item.kind === "recipe"
                  ? foods.find(
                      (r) => r.catalog === "recipe" && r.id === item.templateId,
                    )
                  : undefined;
              setDraft({
                date,
                meal,
                food,
                portion:
                  food && item.kind === "recipe"
                    ? currentPortion(item.portion, food)
                    : undefined,
              });
            }}
          />
        )}
        {error && (
          <div className="callout stack">
            <p role="alert" className="error">
              {error === "denied" ? t("readDenied") : t("readFailed")}
            </p>
            <button
              className="secondary"
              type="button"
              onClick={store.retryRead}
            >
              {t("reopen")}
            </button>
          </div>
        )}
        {store.recoveryWarning && (
          <p className="callout">{t("recoveryWarning")}</p>
        )}
        {store.failed && (
          <div className="callout stack">
            <p role="alert" className="error">
              {!store.canRetry && store.loaded && !store.fromCache
                ? t("reviewLatest")
                : store.writeDenied || error === "denied"
                  ? t("writeDenied")
                  : t("writeFailed")}
            </p>
            <div className="actions">
              {store.canRetry && (
                <button
                  type="button"
                  className="secondary"
                  onClick={store.retry}
                >
                  {t("retry")}
                </button>
              )}
              <button
                type="button"
                className="link-button"
                onClick={store.dismiss}
              >
                {t("dismiss")}
              </button>
              {store.recoverableEntry && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    const recovery = store.recoverableEntry;
                    if (!recovery) return;
                    const { entry, id } = recovery;
                    setPaused(undefined);
                    setDraft({
                      date: entry.date,
                      meal: entry.meal,
                      entry,
                      recoveryId: id,
                    });
                  }}
                >
                  {t("editUnsyncedEntry")}
                </button>
              )}
            </div>
          </div>
        )}
        {shell.update && <p className="callout">{t("updateAvailable")}</p>}
        {paused && (
          <div className="draft-bar actions">
            <button
              className="secondary"
              type="button"
              onClick={() => {
                window.location.hash = paused;
                setPaused(undefined);
              }}
            >
              {t("resumeEntry")}
            </button>
            <button className="link-button" type="button" onClick={clearDraft}>
              {t("cancel")}
            </button>
          </div>
        )}
        {view === "history" && (
          <div className="history-date">
            <button
              type="button"
              className="icon-button previous-day"
              aria-label={t("previousDay")}
              disabled={!date}
              onClick={() => stepHistoryDate(-1)}
            >
              <Icon name="chevron" />
            </button>
            <label className="field">
              <span className="visually-hidden">{t("chooseDate")}</span>
              <input
                type="date"
                value={date}
                onChange={(event) => selectHistoryDate(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="icon-button"
              aria-label={t("nextDay")}
              disabled={!date}
              onClick={() => stepHistoryDate(1)}
            >
              <Icon name="chevron" />
            </button>
          </div>
        )}
        {view === "history" && store.loaded && date && (
          <History
            entries={data.entries}
            goals={data.goals}
            date={date}
            display={display}
            selectDate={selectHistoryDate}
          />
        )}
        {view === "settings" && (
          <Settings
            key={`${calculation}/${initialFood ?? ""}`}
            data={data}
            save={save}
            today={today}
            calculation={calculation}
            initialFood={initialFood}
          />
        )}
        {view === "settings" && !calculation && (
          <div className="settings settings-device stack">
            <section className="settings-card stack">
              <h2>{t("menuSettings")}</h2>
              <PlanningSettings
                hideBreakfast={display.hideBreakfast ?? false}
                changeBreakfast={(hideBreakfast) =>
                  save([
                    {
                      collection: "preferences",
                      id: "display",
                      value: { ...display, id: "display", hideBreakfast },
                    },
                  ])
                }
                database={database}
                uid={user.uid}
                offline={offline}
              />
            </section>
            <section className="settings-card stack">
              <h2 className="section-title">
                <span className="section-icon">
                  <Icon name="cloud" />
                </span>
                {t("offlineUse")}
              </h2>
              <output>
                {shell.status === "ready"
                  ? t("offlineAppReady")
                  : shell.status === "waiting"
                    ? t("preparingAppFiles")
                    : t("offlineAppError")}
              </output>
              {shell.status === "error" && (
                <button
                  className="secondary"
                  type="button"
                  onClick={shell.retry}
                >
                  {t("retryAppFiles")}
                </button>
              )}
              <output>
                {prepared
                  ? t("offlineDiaryReady")
                  : trusted && !persistent
                    ? t("offlineStorageError")
                    : persistent
                      ? t("offlineConnect")
                      : t("offlineDiaryNotSaved")}
              </output>
              <InstallButton />
            </section>
            <section className="settings-card stack">
              <h2 className="section-title">
                <span className="section-icon">
                  <Icon name="person" />
                </span>
                {t("account")}
              </h2>
              <p className="account-email">{user.email}</p>
              <p className="muted">
                {trusted ? t("trustedDevice") : t("sharedDevice")}
              </p>
              <AccountTools
                user={user}
                disabled={
                  offline ||
                  store.pending ||
                  store.failed ||
                  store.checkingRecovery ||
                  signingOut
                }
                finishPending={store.finishPending}
                onDeleted={onSignOut}
              />
              <p className="muted">{t("syncConflict")}</p>
              {(store.pending || store.failed || store.checkingRecovery) && (
                <p>{t("signOutWait")}</p>
              )}
              {signOutError && (
                <p role="alert" className="error">
                  {t("signOutError")}
                </p>
              )}
              <button
                type="button"
                className="secondary"
                disabled={
                  store.pending ||
                  store.failed ||
                  store.checkingRecovery ||
                  signingOut
                }
                onClick={() => void exit()}
              >
                {t("signOut")}
              </button>
            </section>
          </div>
        )}
        {view === "foods" && (
          <FoodLibrary
            tab={tab}
            foods={foods}
            meals={data.meals}
            entries={data.entries}
            offline={offline}
            selectFood={(food) => setFoodPanel({ id: food.id })}
            editMeal={(record) => setPlan({ kind: "meal", record })}
          />
        )}
        {view === recipeFoodView && (
          <RecipeFood
            display={display}
            offline={offline}
            onSave={(value) => {
              save([{ collection: "foods", id: value.id, value }]);
              window.location.hash = "foods/recipes";
            }}
          />
        )}
        {diaryView && (
          <div className="today-grid">
            <Totals
              entries={entries}
              goal={goalOn(data.goals, date)}
              display={display}
            />
            <Diary
              hideBreakfast={display.hideBreakfast}
              entries={entries}
              display={display}
              onAdd={(meal) => {
                setPaused(undefined);
                setDraft({ date, meal });
              }}
              onEdit={(entry) => {
                setPaused(undefined);
                setDraft({ date, meal: entry.meal, entry });
              }}
            />
          </div>
        )}
      </main>
      {choosingMeal && (
        <Panel title={t("logSavedMeal")} onClose={() => setChoosingMeal(false)}>
          <div className="panel-body">
            <ul className="item-list">
              {[...data.meals]
                .sort((a, b) =>
                  foodName(a).localeCompare(foodName(b), language),
                )
                .map((record) => (
                  <li key={record.id}>
                    <button
                      className="list-button"
                      type="button"
                      onClick={() => {
                        setChoosingMeal(false);
                        setPlan({ kind: "log", record, date });
                      }}
                    >
                      {foodName(record)}
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        </Panel>
      )}
      {creating && (
        <Panel title={t("createNew")} onClose={() => setCreating(false)}>
          <div className="panel-body stack">
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setCreating(false);
                setAddingFood(true);
              }}
            >
              {t("ingredient")}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setCreating(false);
                setPlan({ kind: "recipe" });
              }}
            >
              {t("recipe")}
            </button>
            <a className="secondary" href={`#${recipeFoodView}`}>
              {t("aiFromText")}
            </a>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setCreating(false);
                setPlan({ kind: "meal" });
              }}
            >
              {t("savedMeal")}
            </button>
          </div>
        </Panel>
      )}
      {ticket && (
        <MenuConsent
          key={ticket}
          user={user}
          ticket={ticket}
          onClose={() => {
            window.location.hash = "week";
          }}
        />
      )}
      {draft && (
        <Logger
          key={draft.entry?.id ?? `${draft.date}/${draft.meal}`}
          draft={draft}
          foods={foods}
          recent={recent}
          display={display}
          offline={offline}
          visible={!paused}
          onClose={clearDraft}
          onSave={(value) => {
            save(
              [{ collection: "entries", id: value.id, value }],
              draft.recoveryId,
            );
            clearDraft();
          }}
          onDelete={(item) => {
            save([{ collection: "entries", id: item.id }], draft.recoveryId);
            clearDraft();
          }}
          onFood={(value) =>
            save([{ collection: "foods", id: value.id, value }])
          }
          onCalculations={(id) => {
            setPaused(view);
            window.location.hash = `calculations/${encodeURIComponent(id)}`;
          }}
        />
      )}
      {plan && (
        <PlanEditor
          defaultMeal={defaultMeal}
          view={plan}
          foods={foods}
          display={display}
          onClose={() => setPlan(undefined)}
          onSave={(item) => {
            if (item.type === "recipe")
              save([
                {
                  collection: "recipes",
                  id: item.recipe.id,
                  value: item.recipe,
                },
              ]);
            if (item.type === "meal")
              save([
                { collection: "meals", id: item.meal.id, value: item.meal },
              ]);
            if (item.type === "log")
              save(
                item.entries.map((value) => ({
                  collection: "entries",
                  id: value.id,
                  value,
                })),
              );
            if (view === "foods" && item.type !== "log")
              window.location.hash =
                item.type === "recipe" ? "foods/recipes" : "foods/meals";
            setPlan(undefined);
          }}
          onRemove={() => {
            if (plan.kind === "recipe" && plan.record)
              save([{ collection: "recipes", id: plan.record.id }]);
            if (plan.kind === "meal" && plan.record)
              save([{ collection: "meals", id: plan.record.id }]);
            setPlan(undefined);
          }}
        />
      )}
      {addingFood && (
        <Panel title={t("newFood")} onClose={() => setAddingFood(false)}>
          <div className="panel-body">
            <FoodEditor
              display={display}
              onCancel={() => setAddingFood(false)}
              onSave={(value) => {
                save([{ collection: "foods", id: value.id, value }]);
                setAddingFood(false);
                if (view === "foods") window.location.hash = "foods";
              }}
            />
          </div>
        </Panel>
      )}
      {details && foodPanel?.mode !== "edit" && (
        <Panel
          title={foodName(details)}
          onClose={() => setFoodPanel(undefined)}
        >
          <div className="panel-body stack">
            <p>
              {recipeDetails
                ? t("wholeRecipe")
                : t("perQuantity", {
                    amount: String(details.reference.amount),
                    unit: ["g", "kg", "ml", "l"].includes(
                      details.reference.unit,
                    )
                      ? details.reference.unit
                      : labels.units[details.reference.unit],
                  })}{" "}
              <Macro value={details.nutrients} display={display} />
            </p>
            {recipeDetails?.items.some(
              (item) => !foods.some((food) => food.id === item.foodId),
            ) && <p className="error">{t("missingIngredient")}</p>}
            {recipeDetails && serving && (
              <p>
                {recipeDetails.yield.method === "servings"
                  ? t("perServing")
                  : t("perQuantity", { amount: "100", unit: "g" })}{" "}
                <Macro value={serving.nutrients} display={display} />
              </p>
            )}
            <a
              href={`#calculations/${encodeURIComponent(details.id)}`}
              onClick={() => setFoodPanel(undefined)}
            >
              {t("calculations")}
            </a>
            <button
              type="button"
              className="primary"
              disabled={details.missingIngredients}
              onClick={() => {
                setFoodPanel(undefined);
                setDraft({ date: today, meal: defaultMeal, food: details });
              }}
            >
              {t("logFood")}
            </button>
            {recipeDetails ? (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setFoodPanel(undefined);
                  setPlan({ kind: "recipe", record: recipeDetails });
                }}
              >
                {t("editRecipe")}
              </button>
            ) : (
              <button
                type="button"
                className="secondary"
                onClick={() => setFoodPanel({ id: details.id, mode: "edit" })}
              >
                {t("editFood")}
              </button>
            )}
            {personalDetails && foodPanel?.mode !== "archive" && (
              <button
                className="secondary"
                type="button"
                onClick={() =>
                  setFoodPanel({ id: details.id, mode: "archive" })
                }
              >
                {t("archiveFood")}
              </button>
            )}
            {personalDetails && foodPanel?.mode === "archive" && (
              <div className="callout stack">
                <p>{t("archiveFoodPrompt")}</p>
                <button
                  className="danger"
                  type="button"
                  onClick={() => {
                    save([
                      {
                        collection: "foods",
                        id: personalDetails.id,
                        value: { ...personalDetails, archived: true },
                      },
                    ]);
                    setFoodPanel(undefined);
                  }}
                >
                  {t("confirmRemove")}
                </button>
              </div>
            )}
          </div>
        </Panel>
      )}
      {details && foodPanel?.mode === "edit" && (
        <Panel
          title={t("editNamedFood", { name: foodName(details) })}
          onClose={() => setFoodPanel(undefined)}
        >
          <div className="panel-body">
            <FoodEditor
              food={details}
              personal={personalDetails}
              display={display}
              onCancel={() => setFoodPanel({ id: details.id })}
              onSave={(value) => {
                save([{ collection: "foods", id: value.id, value }]);
                setFoodPanel({ id: value.id });
              }}
              onRestore={() => {
                save([{ collection: "foods", id: details.id }]);
                setFoodPanel({ id: details.id });
              }}
            />
          </div>
        </Panel>
      )}
    </div>
  );
}
