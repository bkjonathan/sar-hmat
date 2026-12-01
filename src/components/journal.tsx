"use client";

import { useEffect, useState } from "react";
import { useJournalStore } from "@/data/journal-store";
import {
  currentFoods,
  diaryDateLabel,
  goalOn,
  localDate,
  preferences,
} from "@/domain/journal";
import { Diary, Totals } from "./diary";
import { FoodEditor } from "./food-editor";
import { FoodSearch, Macro } from "./food-fields";
import { type LogDraft, Logger } from "./logger";
import { Settings } from "./settings";
import { Brand, Icon, Panel } from "./ui";

const navigation = {
  today: "ယနေ့",
  foods: "အစားအစာ",
  history: "မှတ်တမ်း",
  settings: "သတ်မှတ်ချက်များ",
};
type View = keyof typeof navigation;

export function Journal() {
  const [view, setView] = useState<View>("today");
  const [draft, setDraft] = useState<LogDraft>();
  const [paused, setPaused] = useState<View>();
  const [today, setToday] = useState("");
  const [history, setHistory] = useState("");
  const [addingFood, setAddingFood] = useState(false);
  const [foodDetails, setFoodDetails] = useState<string>();
  const [archive, setArchive] = useState(false);
  const [calculation, setCalculation] = useState(false);
  const [initialFood, setInitialFood] = useState<string>();
  const [offline, setOffline] = useState(false);
  const { data, error, save } = useJournalStore();
  const date = view === "history" ? history || today : today;
  const diaryView = view === "today" || view === "history";
  const entries = data.entries.filter((item) => item.date === date);
  const foods = currentFoods(data.foods);
  const display = preferences(data);
  const details = foods.find((food) => food.id === foodDetails);
  const personalDetails = data.foods.find((item) => item.id === foodDetails);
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
      const [name, food] = window.location.hash.slice(1).split("/");
      if (name === "main-content") return;
      setCalculation(name === "calculations");
      setInitialFood(food ? decodeURIComponent(food) : undefined);
      setView(
        name === "calculations"
          ? "settings"
          : Object.hasOwn(navigation, name)
            ? (name as View)
            : "today",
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

  function clearDraft() {
    setDraft(undefined);
    setPaused(undefined);
  }

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        အဓိက အကြောင်းအရာသို့
      </a>
      <aside className="rail">
        <Brand />
        <nav aria-label="အဓိက မီနူး">
          {(Object.keys(navigation) as View[]).map((name) => (
            <a
              key={name}
              href={`#${name}`}
              aria-current={view === name ? "page" : undefined}
            >
              <Icon name={name} />
              <span>{navigation[name]}</span>
            </a>
          ))}
        </nav>
      </aside>
      <main id="main-content" className="main-content" tabIndex={-1}>
        <header className="page-heading">
          <div>
            <p className="page-date">{diaryView ? diaryDateLabel(date) : ""}</p>
            <h1>{navigation[view]}</h1>
          </div>
          {diaryView && (
            <button
              className="primary page-add"
              type="button"
              onClick={() => {
                setPaused(undefined);
                setDraft({ date, meal: "breakfast" });
              }}
            >
              <Icon name="plus" />
              စားထားတာ ထည့်မယ်
            </button>
          )}
          {view === "foods" && (
            <button
              className="primary page-add"
              type="button"
              onClick={() => setAddingFood(true)}
            >
              <Icon name="plus" />
              အသစ် ထည့်မယ်
            </button>
          )}
        </header>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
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
              မှတ်တမ်း ဆက်ထည့်မယ်
            </button>
            <button className="link-button" type="button" onClick={clearDraft}>
              မလုပ်တော့ဘူး
            </button>
          </div>
        )}
        {view === "history" && (
          <label className="field history-date">
            နေ့ရက် ရွေးမယ်
            <input
              type="date"
              value={date}
              onChange={(event) => setHistory(event.target.value)}
            />
          </label>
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
        {view === "foods" && (
          <section className="settings">
            <FoodSearch
              foods={foods}
              offline={offline}
              onSelect={(food) => {
                setArchive(false);
                setFoodDetails(food.id);
              }}
            />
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
            <section className="saved" aria-labelledby="saved-heading">
              <div className="section-title">
                <Icon name="bookmark" />
                <h2 id="saved-heading">သိမ်းထားတဲ့ အတွဲများ</h2>
              </div>
              <p>သိမ်းထားတဲ့ အတွဲ မရှိသေးပါ</p>
            </section>
          </div>
        )}
      </main>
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
            save([{ collection: "entries", id: value.id, value }]);
            clearDraft();
          }}
          onDelete={(item) => {
            save([{ collection: "entries", id: item.id }]);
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
      {addingFood && (
        <Panel title="အစားအစာ အသစ်" onClose={() => setAddingFood(false)}>
          <div className="panel-body">
            <FoodEditor
              display={display}
              onCancel={() => setAddingFood(false)}
              onSave={(value) => {
                save([{ collection: "foods", id: value.id, value }]);
                setAddingFood(false);
              }}
            />
          </div>
        </Panel>
      )}
      {details && (
        <Panel title={details.name} onClose={() => setFoodDetails(undefined)}>
          <div className="panel-body stack">
            <p>
              <Macro value={details.nutrients} display={display} />
            </p>
            <a
              href={`#calculations/${encodeURIComponent(details.id)}`}
              onClick={() => setFoodDetails(undefined)}
            >
              တွက်နည်းနှင့် ယူနစ်များ
            </a>
            {personalDetails && !archive && (
              <button
                className="secondary"
                type="button"
                onClick={() => setArchive(true)}
              >
                စာရင်းထဲက ဖယ်မယ်
              </button>
            )}
            {personalDetails && archive && (
              <div className="callout stack">
                <p>အစားအစာစာရင်းက ဖယ်မလား။ အရင် စားသောက်မှတ်တမ်းတွေကို ဆက်ကြည့်လို့ရပါတယ်။</p>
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
                    setFoodDetails(undefined);
                  }}
                >
                  အတည်ပြု ဖယ်မယ်
                </button>
              </div>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}
