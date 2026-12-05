"use client";

import type { User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { useCallback, useEffect, useRef, useState } from "react";
import { useJournalStore } from "@/data/journal-store";
import { preparationKey } from "@/data/offline";
import {
  currentFoods,
  diaryDateLabel,
  goalOn,
  localDate,
  type Mutation,
  preferences,
  repeatedEntries,
} from "@/domain/journal";
import { calculate } from "@/domain/nutrition";
import { currentPortion } from "@/domain/plans";
import { storedLanguage, useLanguage } from "@/i18n/language";
import { AccountTools } from "./account-tools";
import { AiSettings, useAiStatus } from "./ai-settings";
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
import { GoalForm, Settings } from "./settings";
import { DocumentLinks } from "./subpage";
import { type Notice, Toast } from "./toast";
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
  const [goalSkipped, setGoalSkipped] = useState(false);
  const store = useJournalStore(
    database,
    user.uid,
    persistent,
    view === "history" ? history || today : today,
  );
  const { shell } = usePwa();
  const ai = useAiStatus(database, user.uid);
  const [prepared, setPrepared] = useState(false);
  const { data, error, save } = store;
  const [notice, setNotice] = useState<Notice>();
  const dismissNotice = useCallback(() => setNotice(undefined), []);
  // Editors keep the save from the revision they opened with. Undo must use the
  // newest one, whose bases include the change being undone.
  const latestSave = useRef(save);
  useEffect(() => {
    latestSave.current = save;
  });
  function notify(message: string, undo?: Mutation[]) {
    setNotice({
      id: Date.now(),
      message,
      undo: undo && (() => latestSave.current(undo)),
    });
  }
  const [signOutError, setSignOutError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const date = view === "history" ? history || today : today;
  const diaryView = view === "today" || view === "history";
  const activeTab = view === recipeFoodView ? "foods" : view;
  const entries = data.entries.filter((item) => item.date === date);
  const foods = currentFoods(data.foods, data.recipes);
  const display = preferences(data);
  const migratedLanguage = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const title = titleRef.current;
    if (!title || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setScrolled(!entry.isIntersecting),
      { rootMargin: "-44px 0px 0px 0px" },
    );
    observer.observe(title);
    return () => observer.disconnect();
  }, []);
  const pageTitle = t(
    view === recipeFoodView
      ? "recipeToFood"
      : view === "settings" && calculation
        ? "calculations"
        : view,
  );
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
  // Archiving hides an ingredient from every recipe and saved meal that uses it.
  const dependents = personalDetails
    ? [...data.recipes, ...data.meals]
        .filter((plan) =>
          plan.items.some((item) => item.foodId === personalDetails.id),
        )
        .map((plan) => foodName(plan))
    : [];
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

  // Reloading would drop an open draft, or queued writes on a shared device.
  const updateBlocked = Boolean(
    draft || store.pending || store.failed || store.checkingRecovery,
  );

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
      <div className="top-bar" data-scrolled={scrolled || undefined}>
        <span aria-hidden="true">{pageTitle}</span>
      </div>
      <main
        id="main-content"
        className="main-content"
        data-view={view}
        tabIndex={-1}
      >
        <header className="page-heading" data-view={view}>
          <div className="page-heading-copy">
            {view === "settings" && calculation && (
              <a className="back-link page-back" href="#settings">
                <Icon name="back" />
                {t("settings")}
              </a>
            )}
            {diaryView && date && (
              <p className="page-date">{diaryDateLabel(date, language)}</p>
            )}
            <h1 ref={titleRef}>{pageTitle}</h1>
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
                className="secondary tool"
                title={t("logSavedMeal")}
                onClick={() => setChoosingMeal(true)}
              >
                <Icon name="bookmark" />
                <span className="tool-label">{t("logSavedMeal")}</span>
              </button>
            )}
            {(view === "today" || view === "foods") && (
              <button
                type="button"
                className="secondary tool"
                title={t("createNew")}
                onClick={() => setCreating(true)}
              >
                <Icon name="create" />
                <span className="tool-label">{t("createNew")}</span>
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
          <div className="callout stack" data-tone="error">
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
          <div className="callout stack" data-tone="error">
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
        {shell.replaced ? (
          <div className="callout update-callout" data-tone="error">
            <p role="alert">{t("updatedElsewhere")}</p>
            <button
              type="button"
              className="secondary"
              onClick={() => window.location.reload()}
            >
              {t("reloadApp")}
            </button>
          </div>
        ) : (
          shell.update && (
            <div className="callout update-callout">
              <p>{t("updateReady")}</p>
              <button
                type="button"
                className="secondary"
                disabled={updateBlocked}
                onClick={shell.applyUpdate}
              >
                {t("updateNow")}
              </button>
              {updateBlocked && (
                <p className="muted">{t("updateAfterDraft")}</p>
              )}
            </div>
          )
        )}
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
                max={today}
                onChange={(event) => selectHistoryDate(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="icon-button"
              aria-label={t("nextDay")}
              disabled={!date || date >= today}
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
          <div
            className="settings-layout"
            data-mode={calculation ? "calculation" : "overview"}
          >
            {!calculation && (
              <section className="card profile-card" aria-label={t("account")}>
                <span className="avatar" aria-hidden="true">
                  {(user.email ?? "?").slice(0, 1).toUpperCase()}
                </span>
                <span className="profile-copy">
                  <strong className="account-email">{user.email}</strong>
                  <span className="muted">
                    {trusted ? t("trustedDevice") : t("sharedDevice")}
                  </span>
                </span>
              </section>
            )}
            <Settings
              key={`${calculation}/${initialFood ?? ""}`}
              data={data}
              save={save}
              today={today}
              calculation={calculation}
              initialFood={initialFood}
            />
            {!calculation && (
              <div className="settings settings-device">
                <section className="group" id="ai-settings">
                  <h2 className="group-title">{t("aiSettings")}</h2>
                  <AiSettings
                    database={database}
                    uid={user.uid}
                    offline={offline}
                  />
                </section>
                <section className="group">
                  <h2 className="group-title">{t("menuSettings")}</h2>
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
                <section className="group">
                  <h2 className="group-title">{t("offlineUse")}</h2>
                  <div className="list">
                    <output className="row">
                      <span
                        className="row-icon"
                        data-tone={shell.status === "ready" ? "green" : "gray"}
                      >
                        <Icon name="cloud" />
                      </span>
                      <span className="row-label">
                        {shell.status === "ready"
                          ? t("offlineAppReady")
                          : shell.status === "waiting"
                            ? t("preparingAppFiles")
                            : t("offlineAppError")}
                      </span>
                    </output>
                    <output className="row">
                      <span
                        className="row-icon"
                        data-tone={prepared ? "green" : "gray"}
                      >
                        <Icon name="history" />
                      </span>
                      <span className="row-label">
                        {prepared
                          ? t("offlineDiaryReady")
                          : trusted && !persistent
                            ? t("offlineStorageError")
                            : persistent
                              ? t("offlineConnect")
                              : t("offlineDiaryNotSaved")}
                      </span>
                    </output>
                    {shell.status === "error" && (
                      <button
                        className="row row-button"
                        type="button"
                        onClick={shell.retry}
                      >
                        <span className="row-icon" data-tone="blue">
                          <Icon name="download" />
                        </span>
                        <span className="row-label">{t("retryAppFiles")}</span>
                      </button>
                    )}
                  </div>
                  <InstallButton />
                </section>
                <section className="group">
                  <h2 className="group-title">{t("account")}</h2>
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
                    signOut={
                      <button
                        type="button"
                        className="row row-button destructive"
                        disabled={
                          store.pending ||
                          store.failed ||
                          store.checkingRecovery ||
                          signingOut
                        }
                        onClick={() => void exit()}
                      >
                        <span className="row-icon" data-tone="red">
                          <Icon name="logout" />
                        </span>
                        <span className="row-label">{t("signOut")}</span>
                      </button>
                    }
                  />
                  {(store.pending ||
                    store.failed ||
                    store.checkingRecovery) && (
                    <p className="group-footer">{t("signOutWait")}</p>
                  )}
                  {signOutError && (
                    <p role="alert" className="group-footer error">
                      {t("signOutError")}
                    </p>
                  )}
                  <p className="group-footer">{t("syncConflict")}</p>
                </section>
                <section className="group">
                  <h2 className="group-title">{t("helpAndLegal")}</h2>
                  <DocumentLinks fromSettings />
                </section>
              </div>
            )}
          </div>
        )}
        {view === "foods" && (
          <FoodLibrary
            tab={tab}
            foods={foods}
            meals={data.meals}
            entries={data.entries}
            offline={offline}
            archived={data.foods.filter((food) => food.archived)}
            onRestore={({ archived: _archived, ...food }) => {
              save([{ collection: "foods", id: food.id, value: food }]);
              notify(t("toastRestored", { name: foodName(food) }));
            }}
            selectFood={(food) => setFoodPanel({ id: food.id })}
            editMeal={(record) => setPlan({ kind: "meal", record })}
          />
        )}
        {view === recipeFoodView && (
          <RecipeFood
            display={display}
            offline={offline}
            ai={ai}
            onSave={(value) => {
              save([{ collection: "foods", id: value.id, value }]);
              window.location.hash = "foods/recipes";
            }}
          />
        )}
        {view === "today" &&
          store.loaded &&
          !store.fromCache &&
          !data.goals.length &&
          !goalSkipped &&
          today && (
            <section
              className="card stack goal-setup"
              aria-labelledby="goal-setup-heading"
            >
              <h2 id="goal-setup-heading">{t("goalSetupTitle")}</h2>
              <p className="muted">{t("goalSetupDetail")}</p>
              <GoalForm
                protein={null}
                kcal={null}
                onSave={(protein, kcal) => {
                  // Cover diary days already logged, not just today onward.
                  const since = [today, ...data.entries.map((e) => e.date)]
                    .sort()
                    .at(0);
                  if (!since) return;
                  save([
                    {
                      collection: "goals",
                      id: since,
                      value: { id: since, protein, kcal },
                    },
                  ]);
                }}
              />
              <button
                type="button"
                className="link-button"
                onClick={() => setGoalSkipped(true)}
              >
                {t("notNow")}
              </button>
            </section>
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
              date={date}
              entries={entries}
              earlier={data.entries}
              display={display}
              onRepeat={(meal, source) => {
                const copies = repeatedEntries(source, date, meal, foods);
                if (!copies.length) return;
                save(
                  copies.map((value) => ({
                    collection: "entries",
                    id: value.id,
                    value,
                  })),
                );
                notify(
                  t("toastLoggedCount", {
                    count: String(copies.length),
                    meal: labels.meals[meal],
                  }),
                  copies.map((value) => ({
                    collection: "entries",
                    id: value.id,
                  })),
                );
              }}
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
            <ul className="item-list list">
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
                      <span className="row-icon" data-tone="blue">
                        <Icon name="bookmark" />
                      </span>
                      <span className="row-label">{foodName(record)}</span>
                      <Icon name="chevron" />
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        </Panel>
      )}
      {creating && (
        <Panel title={t("createNew")} onClose={() => setCreating(false)}>
          <div className="panel-body">
            <ul className="item-list list">
              <li>
                <button
                  type="button"
                  className="list-button"
                  onClick={() => {
                    setCreating(false);
                    setAddingFood(true);
                  }}
                >
                  <span className="row-icon" data-tone="green">
                    <Icon name="seed" />
                  </span>
                  <span className="row-label">{t("ingredient")}</span>
                  <Icon name="chevron" />
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="list-button"
                  onClick={() => {
                    setCreating(false);
                    setPlan({ kind: "recipe" });
                  }}
                >
                  <span className="row-icon" data-tone="orange">
                    <Icon name="bowl" />
                  </span>
                  <span className="row-label">{t("recipe")}</span>
                  <Icon name="chevron" />
                </button>
              </li>
              <li>
                <a className="list-button" href={`#${recipeFoodView}`}>
                  <span className="row-icon" data-tone="purple">
                    <Icon name="sparkle" />
                  </span>
                  <span className="row-label">{t("aiFromText")}</span>
                  <Icon name="chevron" />
                </a>
              </li>
              <li>
                <button
                  type="button"
                  className="list-button"
                  onClick={() => {
                    setCreating(false);
                    setPlan({ kind: "meal" });
                  }}
                >
                  <span className="row-icon" data-tone="blue">
                    <Icon name="bookmark" />
                  </span>
                  <span className="row-label">{t("savedMeal")}</span>
                  <Icon name="chevron" />
                </button>
              </li>
            </ul>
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
          ai={ai}
          visible={!paused}
          onClose={clearDraft}
          onSave={(value) => {
            const previous = draft.entry;
            save(
              [{ collection: "entries", id: value.id, value }],
              draft.recoveryId,
            );
            clearDraft();
            const food = foodName(value.food);
            notify(
              previous
                ? t("toastUpdated", { food })
                : t("toastLogged", { food, meal: labels.meals[value.meal] }),
              // A recovered draft replaces a write that never reached the server.
              draft.recoveryId
                ? undefined
                : [
                    previous
                      ? { collection: "entries", id: value.id, value: previous }
                      : { collection: "entries", id: value.id },
                  ],
            );
          }}
          onDelete={(item) => {
            save([{ collection: "entries", id: item.id }], draft.recoveryId);
            clearDraft();
            notify(
              t("toastDeleted", { food: foodName(item.food) }),
              draft.recoveryId
                ? undefined
                : [{ collection: "entries", id: item.id, value: item }],
            );
          }}
          onFood={(value) =>
            save([{ collection: "foods", id: value.id, value }])
          }
          onCalculations={(id) => {
            setPaused(view);
            window.location.hash = `calculations/${encodeURIComponent(id)}`;
          }}
          onAiSettings={() => {
            setPaused(view);
            window.location.hash = "settings";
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
            if (item.type === "log" && item.entries.length) {
              save(
                item.entries.map((value) => ({
                  collection: "entries",
                  id: value.id,
                  value,
                })),
              );
              notify(
                t("toastLoggedCount", {
                  count: String(item.entries.length),
                  meal: labels.meals[item.entries[0].meal],
                }),
                item.entries.map((value) => ({
                  collection: "entries",
                  id: value.id,
                })),
              );
            }
            if (view === "foods" && item.type !== "log")
              window.location.hash =
                item.type === "recipe" ? "foods/recipes" : "foods/meals";
            setPlan(undefined);
          }}
          onRemove={() => {
            const removed: Mutation | undefined =
              plan.kind === "recipe" && plan.record
                ? { collection: "recipes", id: plan.record.id }
                : plan.kind === "meal" && plan.record
                  ? { collection: "meals", id: plan.record.id }
                  : undefined;
            if (removed && plan.record) {
              save([removed]);
              notify(t("toastRemoved", { name: foodName(plan.record) }), [
                plan.kind === "recipe" && "yield" in plan.record
                  ? {
                      collection: "recipes",
                      id: plan.record.id,
                      value: plan.record,
                    }
                  : {
                      collection: "meals",
                      id: plan.record.id,
                      value: plan.record,
                    },
              ]);
            }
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
          <div className="panel-body stack food-details">
            <p className="detail-row">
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
              <p className="detail-row">
                {recipeDetails.yield.method === "servings"
                  ? t("perServing")
                  : t("perQuantity", { amount: "100", unit: "g" })}{" "}
                <Macro value={serving.nutrients} display={display} />
              </p>
            )}
            <a
              className="link-button"
              href={`#calculations/${encodeURIComponent(details.id)}`}
              onClick={() => setFoodPanel(undefined)}
            >
              <Icon name="chart" />
              {t("calculations")}
            </a>
            <button
              type="button"
              className="primary block"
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
                className="secondary block"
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
                className="secondary block"
                onClick={() => setFoodPanel({ id: details.id, mode: "edit" })}
              >
                {t("editFood")}
              </button>
            )}
            {personalDetails && foodPanel?.mode !== "archive" && (
              <button
                className="link-button destructive"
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
                {dependents.length > 0 && (
                  <p className="error">
                    {t("archiveFoodUsedIn", { names: dependents.join(", ") })}
                  </p>
                )}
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
                    notify(
                      t("toastRemoved", { name: foodName(personalDetails) }),
                      [
                        {
                          collection: "foods",
                          id: personalDetails.id,
                          value: personalDetails,
                        },
                      ],
                    );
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
      <Toast notice={notice} onDone={dismissNotice} />
    </div>
  );
}
