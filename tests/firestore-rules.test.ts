import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  type Firestore,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import {
  addStarterPack,
  defaultProfile,
  remove,
  save,
  saveProfile,
  saveWeek,
  starterPackSize,
  watchLogs,
  watchProfile,
} from "../src/data/repo.ts";
import type { Food, Log, SavedMeal } from "../src/domain/model.ts";
import { starterFoods, starterMeals } from "../src/domain/starter-pack.ts";

let environment: RulesTestEnvironment;

before(async () => {
  const [host, port] = (
    process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080"
  ).split(":");
  environment = await initializeTestEnvironment({
    projectId: "demo-sarhmat",
    firestore: {
      host,
      port: Number(port),
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });
});

after(async () => {
  await environment?.cleanup();
});

/** A signed-in user's modular Firestore instance. */
function signedIn(uid: string): Firestore {
  return doc(environment.authenticatedContext(uid).firestore(), "x/y")
    .firestore;
}

const stamps = { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
const egg = starterFoods.find((food) => food.id === "starter-egg-boiled");
assert.ok(egg);
const { id: _eggId, ...eggData } = egg;
const eggDoc = { ...eggData, ...stamps };

/** The UTC calendar date this many days from now. */
function dayFromNow(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

function log(overrides: Partial<Log> = {}): Log {
  return {
    id: crypto.randomUUID(),
    date: "2026-12-06",
    meal: "breakfast",
    foodId: egg?.id ?? null,
    name: "ကြက်ဥပြုတ်",
    amount: 1,
    unit: "piece",
    grams: 50,
    nutrients: { kcal: 77.5, protein: 6.29, carbs: 0.56, fat: 5.305, fiber: 0 },
    ...overrides,
  };
}

test("only the owner can read and write their documents", async () => {
  const uid = crypto.randomUUID();
  const mine = signedIn(uid);
  const other = signedIn(crypto.randomUUID());
  const anonymous = doc(
    environment.unauthenticatedContext().firestore(),
    "x/y",
  ).firestore;
  const path = `users/${uid}/foods/egg`;
  await assertSucceeds(setDoc(doc(mine, path), eggDoc));
  await assertSucceeds(getDoc(doc(mine, path)));
  await assertSucceeds(getDocs(collection(mine, `users/${uid}/foods`)));
  for (const db of [other, anonymous]) {
    await assertFails(getDoc(doc(db, path)));
    await assertFails(setDoc(doc(db, path), eggDoc));
    await assertFails(deleteDoc(doc(db, path)));
    await assertFails(getDocs(collection(db, `users/${uid}/logs`)));
    await assertFails(getDoc(doc(db, `users/${uid}`)));
  }
  await assertSucceeds(deleteDoc(doc(mine, path)));
});

test("server-only and removed paths are closed to clients", async () => {
  const uid = crypto.randomUUID();
  const mine = signedIn(uid);
  for (const path of [
    `users/${uid}/private/geminiKey`,
    `users/${uid}/menuConnections/claude`,
    `users/${uid}/journal/foods~egg`,
    `users/${uid}/entries/one`,
    `users/${uid}/journalReceipts/one`,
    `users/${uid}/settings/ai`,
    "oauthGrants/one",
  ]) {
    await assertFails(setDoc(doc(mine, path), { value: 1 }));
    if (!path.endsWith("settings/ai"))
      await assertFails(getDoc(doc(mine, path)));
  }
  await assertSucceeds(getDoc(doc(mine, `users/${uid}/settings/ai`)));
});

test("writes stop while the account is being deleted", async () => {
  const uid = crypto.randomUUID();
  await environment.withSecurityRulesDisabled((context) =>
    setDoc(doc(context.firestore(), `accountDeletions/${uid}`), { at: 1 }),
  );
  await assertFails(
    setDoc(doc(signedIn(uid), `users/${uid}/foods/egg`), eggDoc),
  );
});

test("foods are checked for shape, enums and ranges", async () => {
  const uid = crypto.randomUUID();
  const ref = doc(signedIn(uid), `users/${uid}/foods/f`);
  const bad: Record<string, unknown>[] = [
    { ...eggDoc, type: "drink" },
    { ...eggDoc, extra: true },
    { ...eggDoc, name: "" },
    { ...eggDoc, per: { amount: 0, unit: "g" } },
    { ...eggDoc, per: { amount: 100, unit: "cup" } },
    { ...eggDoc, nutrients: { ...eggDoc.nutrients, kcal: -1 } },
    { ...eggDoc, nutrients: { kcal: 1, protein: 1 } },
    { ...eggDoc, portions: { handful: 30 } },
    { ...eggDoc, portions: { piece: -50 } },
    { ...eggDoc, source: { kind: "guess" } },
    { ...eggDoc, source: { kind: "usda", url: "http://example.com" } },
    { ...eggDoc, ingredients: [{ foodId: "x", grams: 1 }] },
    { ...eggDoc, type: "recipe", ingredients: [] },
    { ...eggDoc, updatedAt: new Date(0) },
  ];
  for (const data of bad) await assertFails(setDoc(ref, data));
  await assertSucceeds(
    setDoc(ref, {
      ...eggDoc,
      nutrients: { kcal: 0, protein: null, carbs: null, fat: 0, fiber: null },
    }),
  );
  await assertSucceeds(
    setDoc(ref, {
      ...eggDoc,
      type: "recipe",
      ingredients: [{ foodId: "starter-egg-boiled", grams: 50 }],
    }),
  );
});

test("logs, saved meals, weeks and the profile are checked", async () => {
  const uid = crypto.randomUUID();
  const db = signedIn(uid);
  await assert.doesNotReject(save(db, uid, "logs", [log()]));
  for (const data of [
    log({ date: "2026-13-01" }),
    log({ meal: "brunch" as Log["meal"] }),
    log({ unit: "handful" as Log["unit"] }),
    log({ amount: 0 }),
    log({ name: "" }),
    log({ date: "2026-02-31" }),
    log({ date: dayFromNow(3) }),
    log({ amount: 1001, unit: "piece" }),
    log({ amount: 101, unit: "kg" }),
    log({ amount: 100_001, unit: "g" }),
  ])
    await assert.rejects(save(db, uid, "logs", [data]));
  // Up to a day ahead is allowed for time zones ahead of UTC.
  await assert.doesNotReject(
    save(db, uid, "logs", [log({ date: dayFromNow(0) })]),
  );
  await assert.doesNotReject(
    save(db, uid, "logs", [log({ date: dayFromNow(1) })]),
  );
  await assert.doesNotReject(
    save(db, uid, "logs", [
      log({ amount: 1000, unit: "piece" }),
      log({ amount: 100_000, unit: "g" }),
      log({ amount: 100, unit: "kg" }),
    ]),
  );

  const meal: SavedMeal = {
    id: "m",
    name: "မနက်စာ",
    nameEn: "",
    items: [{ foodId: "starter-egg-boiled", amount: 1, unit: "piece" }],
  };
  await assert.doesNotReject(save(db, uid, "savedMeals", [meal]));
  await assert.rejects(
    save(db, uid, "savedMeals", [
      { ...meal, items: Array(31).fill(meal.items[0]) },
    ]),
  );

  const day = { breakfast: [], lunch: [], dinner: [], snack: [] };
  const week = { id: "2026-11-30", days: { "2026-11-30": day }, revision: 0 };
  await assert.doesNotReject(saveWeek(db, uid, week));
  await assert.rejects(saveWeek(db, uid, { ...week, id: "next-week" }));
  const eight = Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => [`2026-12-0${i + 1}`, day]),
  );
  await assert.rejects(saveWeek(db, uid, { ...week, days: eight }));

  const profile = defaultProfile();
  await assert.doesNotReject(saveProfile(db, uid, profile));
  await assert.doesNotReject(
    saveProfile(db, uid, { ...profile, goals: { protein: 120, kcal: 2000 } }),
  );
  await assert.rejects(
    saveProfile(db, uid, { ...profile, language: "fr" as "en" }),
  );
  await assert.rejects(
    saveProfile(db, uid, { ...profile, goals: { protein: -1, kcal: null } }),
  );
  await assert.doesNotReject(
    saveProfile(db, uid, { ...profile, goals: { protein: 500, kcal: 10_000 } }),
  );
  await assert.rejects(
    saveProfile(db, uid, { ...profile, goals: { protein: 501, kcal: null } }),
  );
  await assert.rejects(
    saveProfile(db, uid, { ...profile, goals: { protein: 100, kcal: 10_001 } }),
  );
  await assertFails(deleteDoc(doc(db, `users/${uid}`)));
});

test("the repo reads back what it writes", async () => {
  const uid = crypto.randomUUID();
  const db = signedIn(uid);
  const first = log({ date: "2026-12-01" });
  const outside = log({ date: "2026-11-01" });
  await save(db, uid, "logs", [first, outside]);
  const logs = await new Promise<Log[]>((resolve, reject) => {
    const stop = watchLogs(
      db,
      uid,
      "2026-12-01",
      "2026-12-07",
      (items) => {
        stop();
        resolve(items);
      },
      reject,
    );
  });
  assert.deepEqual(
    logs.map((item) => item.id),
    [first.id],
  );
  assert.equal(typeof logs[0].createdAt, "number");
  await remove(db, uid, "logs", [first.id]);
  assert.equal(
    (await getDoc(doc(db, `users/${uid}/logs/${first.id}`))).exists(),
    false,
  );
  const profile = await new Promise((resolve, reject) => {
    const stop = watchProfile(
      db,
      uid,
      (value) => {
        stop();
        resolve(value);
      },
      reject,
    );
  });
  assert.deepEqual(profile, defaultProfile());
});

test("the starter pack passes the rules and never adds duplicates", async () => {
  const uid = crypto.randomUUID();
  const db = signedIn(uid);
  const total = starterPackSize.foods + starterPackSize.savedMeals;
  assert.deepEqual(await addStarterPack(db, uid), { added: total, skipped: 0 });

  // An edited starter food stays as the user left it.
  const rice = starterFoods.find((food) => food.id === "starter-rice-cooked");
  assert.ok(rice);
  const edited: Food = { ...rice, name: "ထမင်း" };
  await save(db, uid, "foods", [edited]);
  await remove(db, uid, "savedMeals", [starterMeals[0].id]);

  assert.deepEqual(await addStarterPack(db, uid), {
    added: 1,
    skipped: total - 1,
  });
  assert.deepEqual(await addStarterPack(db, uid), { added: 0, skipped: total });
  const foods = await getDocs(collection(db, `users/${uid}/foods`));
  const meals = await getDocs(collection(db, `users/${uid}/savedMeals`));
  assert.equal(foods.size, starterPackSize.foods);
  assert.equal(meals.size, starterPackSize.savedMeals);
  assert.equal(
    foods.docs.find((item) => item.id === rice.id)?.get("name"),
    "ထမင်း",
  );
});
