"use client";

import type { User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  addStarterPack,
  defaultProfile,
  patchProfile,
  remove,
  save,
  saveProfile,
  saveWeek,
  watchList,
  watchLogs,
  watchProfile,
  watchWeek,
} from "@/data/repo";
import {
  addDays,
  diaryDateLabel,
  localDate,
  routeDate,
  weekOf,
} from "@/domain/dates";
import {
  logFor,
  recentFoodIds,
  repeatLogs,
  savedMealLogs,
} from "@/domain/diary";
import type {
  Food,
  Log,
  Meal,
  MenuItem,
  Profile,
  SavedMeal,
  Week,
} from "@/domain/model";
import { recipeValues } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { applyChange } from "../../functions/menu-week.js";
import { useAiStatus } from "./ai-settings";
import { DayPicker, Diary, GoalSetup, Totals } from "./diary";
import {
  IngredientForm,
  MealForm,
  RecipeForm,
  RemoveButton,
} from "./food-forms";
import { Foods, type NewKind, NewSheet, type Segment, segments } from "./foods";
import { Trends } from "./history";
import { type LogDraft, LogSheet } from "./log-sheet";
import { MenuConsent } from "./menu-consent";
import { usePwa } from "./pwa";
import { Settings, StarterPack } from "./settings";
import { type Notice, Toast } from "./toast";
import { Brand, Icon, Panel } from "./ui";
import {
  type MenuChange,
  type Planned,
  usePlanned,
  WeeklyMenu,
} from "./weekly-menu";

const tabs = ["today", "foods", "history", "menu", "settings"] as const;
type Tab = (typeof tabs)[number];
type Route = { tab: Tab; date?: string; segment: Segment; ticket?: string };
type Sheet =
  | { kind: "log"; draft: LogDraft }
  | { kind: "new" }
  | { kind: "ingredient"; food?: Food }
  | { kind: "recipe"; food?: Food }
  | { kind: "savedMeal"; meal?: SavedMeal };

function readRoute(): Route | null {
  const [name, detail] = window.location.hash.slice(1).split("/");
  if (name === "main-content") return null;
  const segment = segments.find((item) => item === detail) ?? "ingredients";
  if (name === "connect-menu") return { tab: "menu", segment, ticket: detail };
  if (name === "foods") return { tab: "foods", segment };
  if (name === "menu" || name === "week") return { tab: "menu", segment };
  if (name === "settings") return { tab: "settings", segment };
  if (name === "history" || name === "diary") {
    // A typed or old link may hold an impossible or future date: show the
    // nearest real day instead, without adding a history entry.
    const date = routeDate(detail, localDate());
    if (date && date !== detail)
      window.history.replaceState(null, "", `#history/${date}`);
    return { tab: "history", segment, date };
  }
  return { tab: "today", segment };
}

const goalSkipKey = "sarhmat-goal-setup-skipped";

/** The meal a new entry starts in, from the time of day. */
function mealNow(hideBreakfast: boolean): Meal {
  const hour = new Date().getHours();
  if (hour < 11 && !hideBreakfast) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 21) return "dinner";
  return "snack";
}

/** A live Firestore value. `key` names everything `start` reads. */
function useLive<T>(
  key: string,
  start: (onData: (value: T) => void, onError: () => void) => () => void,
) {
  const [state, setState] = useState<{
    key: string;
    value?: T;
    failed?: boolean;
  }>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key changes whenever the query does.
  useEffect(
    () =>
      start(
        (value) => setState({ key, value }),
        () => setState({ key, failed: true }),
      ),
    [key],
  );
  return state?.key === key ? state : undefined;
}

export function App({
  database: db,
  user,
  onSignOut,
}: {
  database: Firestore;
  user: User;
  /** Pass true to sign out even with changes that have not synced. */
  onSignOut: (force?: boolean) => Promise<void>;
}) {
  const uid = user.uid;
  const { foodName, labels, language, setLanguage, t } = useLanguage();
  const [route, setRoute] = useState<Route>({
    tab: "today",
    segment: "ingredients",
  });
  const [goalSkipped, setGoalSkipped] = useState(false);
  const [today, setToday] = useState("");
  const [online, setOnline] = useState(true);
  const [failed, setFailed] = useState(false);
  const [sheet, setSheet] = useState<Sheet>();
  const [notice, setNotice] = useState<Notice>();
  const dismissNotice = useCallback(() => setNotice(undefined), []);
  const { shell } = usePwa();
  const ai = useAiStatus(db, uid);
  // History shows the chosen day (yesterday by default); Today shows today.
  const date =
    route.tab === "history"
      ? (route.date ?? (today && addDays(today, -1)))
      : today;
  const [menuWeek, setMenuWeek] = useState<string>();
  // The menu shows the week chosen there; Today shows this week's plan.
  const weekStart =
    route.tab === "menu"
      ? (menuWeek ?? (today && weekOf(today)))
      : today && weekOf(today);

  const foodState = useLive<Food[]>(`foods/${uid}`, (ok, fail) =>
    watchList(db, uid, "foods", ok, fail),
  );
  const mealState = useLive<SavedMeal[]>(`meals/${uid}`, (ok, fail) =>
    watchList(db, uid, "savedMeals", ok, fail),
  );
  const profileState = useLive<{ profile: Profile; isNew: boolean }>(
    `profile/${uid}`,
    (ok, fail) =>
      watchProfile(db, uid, (profile, isNew) => ok({ profile, isNew }), fail),
  );
  // The shown day and the 30 days before it: trends, repeats and recents.
  const windowStart = date && addDays(date, -30);
  const windowState = useLive<Log[]>(`logs/${uid}/${date}`, (ok, fail) =>
    date ? watchLogs(db, uid, windowStart, date, ok, fail) : () => {},
  );
  const weekState = useLive<Week>(`week/${uid}/${weekStart}`, (ok, fail) =>
    weekStart ? watchWeek(db, uid, weekStart, ok, fail) : () => {},
  );
  const foods = foodState?.value ?? [];
  const savedMeals = mealState?.value ?? [];
  const saved = profileState?.value?.profile;
  const windowLogs = windowState?.value ?? [];
  const dayLogs = windowLogs.filter((log) => log.date === date);
  const resolvePlanned = usePlanned(foods, savedMeals);
  /** What the menu plans for this meal, leaving out deleted foods. */
  const plannedFor = (day: string, meal: Meal): Planned[] =>
    (weekState?.value?.days[day]?.[meal] ?? [])
      .map(resolvePlanned)
      .filter((planned) => !planned.missing);
  // Until the profile is first saved, keep the language chosen at sign-in.
  const profile: Profile =
    saved && saved.createdAt !== undefined
      ? saved
      : { ...(saved ?? defaultProfile()), language };
  const readFailed = [
    foodState,
    mealState,
    profileState,
    windowState,
    weekState,
  ].some((state) => state?.failed);
  const loaded = Boolean(foodState?.value && mealState?.value);
  const savedLanguage =
    saved?.createdAt !== undefined ? saved.language : undefined;

  useEffect(() => {
    if (savedLanguage) setLanguage(savedLanguage);
  }, [savedLanguage, setLanguage]);

  useEffect(() => {
    setGoalSkipped(localStorage.getItem(goalSkipKey) === "yes");
  }, []);

  // A new account gets its profile and the starter foods, so no screen
  // starts empty. Running the pack again never duplicates anything.
  const isNew = profileState?.value?.isNew === true;
  const seeded = useRef(false);
  const [seeding, setSeeding] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per new account.
  useEffect(() => {
    if (!isNew || seeded.current) return;
    seeded.current = true;
    setSeeding(true);
    write(saveProfile(db, uid, { ...defaultProfile(), language }));
    addStarterPack(db, uid)
      .catch(() => setFailed(true))
      .finally(() => setSeeding(false));
  }, [isNew]);

  useEffect(() => {
    const readLocation = () => {
      const next = readRoute();
      if (!next) return;
      setRoute(next);
      setSheet(undefined);
    };
    const readDate = () => setToday(localDate());
    const readConnection = () => setOnline(navigator.onLine);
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

  /** Writes queue offline; only a rejected write needs the banner. */
  function write(promise: Promise<void>) {
    promise.catch(() => setFailed(true));
  }

  function notify(message: string, undo?: () => Promise<void>) {
    setNotice({
      id: Date.now(),
      message,
      undo: undo && (() => write(undo())),
    });
  }

  function selectDate(next: string) {
    window.history.replaceState(null, "", `#history/${next}`);
    setRoute({ ...route, tab: "history", date: next });
  }

  function repeatMeal(meal: Meal, source: Log[]) {
    const copies = repeatLogs(source, date);
    if (!copies.length) return;
    write(save(db, uid, "logs", copies));
    notify(
      t("toastLoggedCount", {
        count: String(copies.length),
        meal: labels.meals[meal],
      }),
      () =>
        remove(
          db,
          uid,
          "logs",
          copies.map((log) => log.id),
        ),
    );
  }

  function saveLogs(logs: Log[], previous?: Log) {
    write(save(db, uid, "logs", logs));
    setSheet(undefined);
    const meal = labels.meals[logs[0].meal];
    if (previous) {
      notify(t("toastUpdated", { food: logName(logs[0]) }), () =>
        save(db, uid, "logs", [previous]),
      );
      return;
    }
    const ids = logs.map((log) => log.id);
    notify(
      logs.length === 1
        ? t("toastLogged", { food: logName(logs[0]), meal })
        : t("toastLoggedCount", { count: String(logs.length), meal }),
      () => remove(db, uid, "logs", ids),
    );
  }

  function logName(log: Log) {
    const food = foods.find((item) => item.id === log.foodId);
    return food ? foodName(food) : log.name;
  }

  function deleteLog(log: Log) {
    write(remove(db, uid, "logs", [log.id]));
    setSheet(undefined);
    notify(t("toastDeleted", { food: logName(log) }), () =>
      save(db, uid, "logs", [log]),
    );
  }

  /** Saves foods, and refreshes every recipe that uses a changed ingredient. */
  function saveFoods(changed: Food[]) {
    const all = [
      ...foods.filter((food) => !changed.some((item) => item.id === food.id)),
      ...changed,
    ];
    const ids = new Set(changed.map((food) => food.id));
    const recipes = all
      .filter(
        (food) =>
          food.type === "recipe" &&
          !ids.has(food.id) &&
          food.ingredients?.some((item) => ids.has(item.foodId)),
      )
      .map((recipe) => ({
        ...recipe,
        ...recipeValues(recipe.ingredients ?? [], all, recipe.yield),
      }));
    write(save(db, uid, "foods", [...changed, ...recipes]));
  }

  function archive(food: Food, archived: boolean) {
    saveFoods([{ ...food, archived }]);
    setSheet(undefined);
    notify(
      t(archived ? "toastRemoved" : "toastRestored", { name: foodName(food) }),
      () => save(db, uid, "foods", [food]),
    );
  }

  function changeMenu(change: MenuChange) {
    const week = weekState?.value;
    if (!week) return;
    // Every day it writes holds all four meals.
    const days = applyChange(week.days, change) as Week["days"];
    write(saveWeek(db, uid, { ...week, days }));
  }

  /** Opens the log sheet with what was planned. */
  function logPlanned(day: string, meal: Meal, item: MenuItem) {
    const draft = { date: day, meal };
    const food =
      item.kind === "food" && foods.find((each) => each.id === item.foodId);
    const saved =
      item.kind === "savedMeal" &&
      savedMeals.find((each) => each.id === item.mealId);
    setSheet({
      kind: "log",
      draft:
        food && item.kind === "food"
          ? {
              ...draft,
              food,
              portion: { amount: item.amount, unit: item.unit },
            }
          : saved
            ? { ...draft, savedMeal: saved }
            : { ...draft, query: item.kind === "dish" ? item.name : "" },
    });
  }

  /** One tap on Today: logs a planned food or saved meal as planned. */
  function logPlannedNow(meal: Meal, item: MenuItem) {
    if (item.kind === "dish") {
      // No nutrition yet: start a new food with the dish's name.
      setSheet({ kind: "log", draft: { date, meal, newFood: item.name } });
      return;
    }
    const food =
      item.kind === "food" && foods.find((each) => each.id === item.foodId);
    const saved =
      item.kind === "savedMeal" &&
      savedMeals.find((each) => each.id === item.mealId);
    const entry =
      food && item.kind === "food"
        ? logFor(food, item.amount, item.unit, date, meal)
        : null;
    const logs = entry
      ? [entry]
      : saved
        ? savedMealLogs(saved, foods, date, meal)
        : [];
    if (logs.length) saveLogs(logs);
    else logPlanned(date, meal, item);
  }

  function updateProfile(changes: Partial<Profile>) {
    write(patchProfile(db, uid, changes));
  }

  function starterPack() {
    addStarterPack(db, uid).then(
      ({ added, skipped }) =>
        notify(
          t("starterDone", { added: String(added), skipped: String(skipped) }),
        ),
      () => notify(t("starterFailed")),
    );
  }

  function openNew(kind: NewKind) {
    setSheet({ kind });
  }

  const starter =
    loaded && !foods.length && !isNew && !seeding ? (
      <StarterPack card onConfirm={starterPack} />
    ) : undefined;
  const pageTitle = t(route.tab === "settings" ? "settingsTab" : route.tab);
  const dayView = route.tab === "today" || route.tab === "history";
  const banner: Message | undefined = readFailed
    ? "readFailed"
    : failed
      ? "writeFailed"
      : !online
        ? "offlineBanner"
        : undefined;

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        {t("skipToContent")}
      </a>
      <aside className="rail">
        <Brand />
        <nav aria-label={t("navigation")} data-active={route.tab}>
          {tabs.map((name) => (
            <a
              key={name}
              href={`#${name}`}
              aria-current={route.tab === name ? "page" : undefined}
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
        data-view={route.tab}
        tabIndex={-1}
      >
        <header className="page-heading">
          <div className="page-heading-copy">
            {dayView && date && (
              <p className="page-date">{diaryDateLabel(date, language)}</p>
            )}
            <h1 ref={titleRef}>{pageTitle}</h1>
          </div>
          {(dayView || route.tab === "foods") && (
            <div className="page-tools actions">
              {dayView && (
                <button
                  className="primary page-add"
                  type="button"
                  disabled={!date}
                  onClick={() =>
                    setSheet({
                      kind: "log",
                      draft: { date, meal: mealNow(profile.hideBreakfast) },
                    })
                  }
                >
                  <Icon name="plus" />
                  {t("logFood")}
                </button>
              )}
              {route.tab !== "history" && (
                <button
                  className={
                    route.tab === "foods"
                      ? "primary page-add"
                      : "secondary tool"
                  }
                  type="button"
                  title={t("createNew")}
                  onClick={() => setSheet({ kind: "new" })}
                >
                  <Icon name={route.tab === "foods" ? "plus" : "create"} />
                  <span
                    className={route.tab === "foods" ? undefined : "tool-label"}
                  >
                    {t("newItem")}
                  </span>
                </button>
              )}
            </div>
          )}
        </header>
        {banner && (
          <div
            className="callout status-banner"
            data-tone={banner === "offlineBanner" ? undefined : "error"}
            role={banner === "offlineBanner" ? undefined : "alert"}
          >
            <p>{t(banner)}</p>
            {banner === "writeFailed" && (
              <button
                type="button"
                className="link-button"
                onClick={() => setFailed(false)}
              >
                {t("dismiss")}
              </button>
            )}
            {banner === "readFailed" && (
              <button
                type="button"
                className="link-button"
                onClick={() => window.location.reload()}
              >
                {t("reopen")}
              </button>
            )}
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
                disabled={Boolean(sheet)}
                onClick={shell.applyUpdate}
              >
                {t("updateNow")}
              </button>
            </div>
          )
        )}
        {route.tab === "history" && date && (
          <>
            <DayPicker date={date} today={today} onDate={selectDate} />
            {windowState?.value && (
              <Trends
                logs={windowLogs}
                goals={profile.goals}
                date={date}
                onDate={selectDate}
              />
            )}
          </>
        )}
        {route.tab === "today" &&
          profileState?.value &&
          !profileState.value.isNew &&
          profile.goals.protein === null &&
          profile.goals.kcal === null &&
          !goalSkipped && (
            <GoalSetup
              onSave={(goals) => updateProfile({ goals })}
              onSkip={() => {
                localStorage.setItem(goalSkipKey, "yes");
                setGoalSkipped(true);
              }}
            />
          )}
        {dayView && starter}
        {dayView && date && (
          <div className="today-grid">
            <Totals logs={dayLogs} goals={profile.goals} />
            <Diary
              date={date}
              logs={dayLogs}
              earlier={windowLogs}
              foods={foods}
              hideBreakfast={profile.hideBreakfast}
              planned={
                route.tab === "today"
                  ? (meal: Meal) => plannedFor(date, meal)
                  : undefined
              }
              onLogPlanned={logPlannedNow}
              onAdd={(meal: Meal) =>
                setSheet({ kind: "log", draft: { date, meal } })
              }
              onEdit={(log) =>
                setSheet({
                  kind: "log",
                  draft: { date: log.date, meal: log.meal, log },
                })
              }
              onRepeat={repeatMeal}
            />
          </div>
        )}
        {route.tab === "menu" && weekStart && (
          <WeeklyMenu
            key={weekStart}
            start={weekStart}
            today={today}
            week={weekState?.value}
            foods={foods}
            savedMeals={savedMeals}
            profile={profile}
            onWeek={setMenuWeek}
            onChange={changeMenu}
            onLog={logPlanned}
          />
        )}
        {route.tab === "foods" && (
          <Foods
            segment={route.segment}
            foods={foods}
            savedMeals={savedMeals}
            starter={starter}
            onFood={(food) => setSheet({ kind: food.type, food })}
            onMeal={(meal) => setSheet({ kind: "savedMeal", meal })}
            onRestore={(food) => archive(food, false)}
          />
        )}
        {route.tab === "settings" && (
          <Settings
            database={db}
            user={user}
            profile={profile}
            offline={!online}
            onProfile={updateProfile}
            onStarterPack={starterPack}
            onSignOut={onSignOut}
          />
        )}
      </main>
      {route.ticket && (
        <MenuConsent
          key={route.ticket}
          user={user}
          ticket={route.ticket}
          onClose={() => {
            window.location.hash = "menu";
          }}
        />
      )}
      {sheet?.kind === "log" && (
        <LogSheet
          draft={sheet.draft}
          foods={foods}
          savedMeals={savedMeals}
          recentIds={recentFoodIds(windowLogs)}
          planned={plannedFor(sheet.draft.date, sheet.draft.meal)}
          ai={ai}
          offline={!online}
          onSave={saveLogs}
          onDelete={deleteLog}
          onNewFood={(food) => saveFoods([food])}
          onClose={() => setSheet(undefined)}
        />
      )}
      {sheet?.kind === "new" && (
        <NewSheet onChoose={openNew} onClose={() => setSheet(undefined)} />
      )}
      {sheet?.kind === "ingredient" && (
        <Panel
          title={sheet.food ? foodName(sheet.food) : t("newFood")}
          onClose={() => setSheet(undefined)}
        >
          <IngredientForm
            food={sheet.food}
            ai={ai}
            offline={!online}
            onCancel={() => setSheet(undefined)}
            onSave={(food) => {
              saveFoods([food]);
              setSheet(undefined);
              if (route.tab === "foods") window.location.hash = "foods";
            }}
            remove={
              sheet.food && (
                <ArchiveButton food={sheet.food} onArchive={archive} />
              )
            }
          />
        </Panel>
      )}
      {sheet?.kind === "recipe" && (
        <Panel
          title={sheet.food ? foodName(sheet.food) : t("newRecipe")}
          onClose={() => setSheet(undefined)}
        >
          <RecipeForm
            food={sheet.food}
            foods={foods}
            ai={ai}
            offline={!online}
            onCancel={() => setSheet(undefined)}
            onSave={(recipe, added) => {
              write(save(db, uid, "foods", [...added, recipe]));
              setSheet(undefined);
              if (route.tab === "foods") window.location.hash = "foods/recipes";
            }}
            remove={
              sheet.food && (
                <ArchiveButton food={sheet.food} onArchive={archive} />
              )
            }
          />
        </Panel>
      )}
      {sheet?.kind === "savedMeal" && (
        <Panel
          title={sheet.meal ? foodName(sheet.meal) : t("newSavedMeal")}
          onClose={() => setSheet(undefined)}
        >
          <MealForm
            meal={sheet.meal}
            foods={foods}
            onCancel={() => setSheet(undefined)}
            onSave={(meal) => {
              write(save(db, uid, "savedMeals", [meal]));
              setSheet(undefined);
              if (route.tab === "foods") window.location.hash = "foods/meals";
            }}
            remove={
              sheet.meal && (
                <RemoveButton
                  label="delete"
                  prompt="deletePlanPrompt"
                  onConfirm={() => {
                    const meal = sheet.meal;
                    if (!meal) return;
                    write(remove(db, uid, "savedMeals", [meal.id]));
                    setSheet(undefined);
                    notify(t("toastRemoved", { name: foodName(meal) }), () =>
                      save(db, uid, "savedMeals", [meal]),
                    );
                  }}
                />
              )
            }
          />
        </Panel>
      )}
      <Toast notice={notice} onDone={dismissNotice} />
    </div>
  );
}

function ArchiveButton({
  food,
  onArchive,
}: {
  food: Food;
  onArchive: (food: Food, archived: boolean) => void;
}) {
  return food.archived ? null : (
    <RemoveButton
      label="archiveFood"
      prompt="archiveFoodPrompt"
      onConfirm={() => onArchive(food, true)}
    />
  );
}
