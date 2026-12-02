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
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import {
  journalCollection,
  readJournal,
  writeJournal,
} from "../src/data/firestore-journal.ts";
import { starterFoods } from "../src/domain/catalogue.ts";
import { entryFor } from "../src/domain/journal.ts";
import type { Food } from "../src/domain/nutrition.ts";
import { recipeBasis } from "../src/domain/plans.ts";

let environment: RulesTestEnvironment;
const projectId = "demo-sarhmat";
const validationUid = crypto.randomUUID();

before(async () => {
  const [host, port] = (
    process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080"
  ).split(":");
  environment = await initializeTestEnvironment({
    projectId,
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

test("two signed-in users and an anonymous client are isolated on the complete journal path", async () => {
  const alice = environment.authenticatedContext("alice").firestore();
  const bob = environment.authenticatedContext("bob").firestore();
  const anonymous = environment.unauthenticatedContext().firestore();
  const entry = entryFor("2026-12-01", "lunch", starterFoods[0], {
    amount: 100,
    unit: "g",
  });
  assert.ok(entry);
  const path = `users/alice/journal/entries~${entry.id}`;
  const record = {
    kind: "entries",
    id: entry.id,
    deleted: false,
    value: entry,
  };
  await assertSucceeds(setDoc(doc(alice, path), record));
  await assertFails(getDoc(doc(bob, path)));
  await assertFails(getDoc(doc(anonymous, path)));
  await assertFails(setDoc(doc(bob, path), record));
  await assertFails(deleteDoc(doc(bob, path)));
  await assertFails(setDoc(doc(bob, "catalogue", "test"), { name: "change" }));
  await assertSucceeds(getDoc(doc(alice, path)));
  await assertSucceeds(
    setDoc(doc(alice, path), { kind: "entries", id: entry.id, deleted: true }),
  );
  assert.equal((await getDoc(doc(alice, path))).data()?.deleted, true);
  await assertSucceeds(deleteDoc(doc(alice, path)));
});

test("ownership does not bypass validation and an invalid batch applies none of its mutations", async () => {
  const alice = environment.authenticatedContext(validationUid).firestore();
  const day = "2026-12-01";
  const goal = doc(alice, "users", validationUid, "journal", `goals~${day}`);
  const valid = {
    kind: "goals",
    id: day,
    deleted: false,
    value: { id: day, protein: 130, kcal: null },
  };
  await assertFails(
    setDoc(goal, { ...valid, value: { ...valid.value, protein: -130 } }),
  );
  await assertFails(
    setDoc(goal, { ...valid, value: { ...valid.value, protein: Number.NaN } }),
  );
  await assertFails(setDoc(goal, { ...valid, extra: "field" }));
  await assertFails(setDoc(goal, { ...valid, id: "2026-12-02" }));
  const malformed = doc(alice, "users", validationUid, "journal", "meals~m1");
  const batch = writeBatch(alice);
  batch.set(goal, valid);
  batch.set(malformed, {
    kind: "meals",
    id: "m1",
    deleted: false,
    value: {
      id: "m1",
      name: "test",
      items: [{ foodId: "egg", portion: { amount: 1, unit: "unknown" } }],
    },
  });
  await assertFails(batch.commit());
  assert.equal((await getDoc(goal)).exists(), false);
  await assertSucceeds(setDoc(goal, valid));
});

test("personal labels, preferences, saved meals and recipes pass with valid zero and unknown nutrients", async () => {
  const alice = environment.authenticatedContext("alice").firestore();
  const food: Food = {
    ...starterFoods[0],
    nutrients: { kcal: null, protein: 0 },
    source: { kind: "label", detail: "Label test" },
  };
  const items = Array.from({ length: 6 }, () => ({
    foodId: food.id,
    portion: { amount: 100, unit: "g" as const },
  }));
  const id = "recipe";
  const yieldInfo = { method: "servings" as const, amount: 4 };
  const basis = recipeBasis(items, [food], yieldInfo, {
    id,
    name: "recipe",
    revision: "v1",
  });
  assert.ok(basis);
  const records = [
    { kind: "foods", id: food.id, value: food },
    {
      kind: "preferences",
      id: "display",
      value: { id: "display", protein: 1, kcal: 2 },
    },
    {
      kind: "meals",
      id: "meal",
      value: { id: "meal", name: "Breakfast", items },
    },
    {
      kind: "recipes",
      id,
      value: { id, name: "recipe", items, yield: yieldInfo, food: basis },
    },
  ];
  for (const record of records) {
    await assert.doesNotReject(
      setDoc(
        doc(alice, "users", "alice", "journal", `${record.kind}~${record.id}`),
        { ...record, deleted: false },
      ),
      record.kind,
    );
  }
});

test("a thirty-ingredient bilingual recipe persists atomically and reloads in order", async () => {
  const uid = crypto.randomUUID();
  const db = doc(
    environment.authenticatedContext(uid).firestore(),
    "probe/example",
  ).firestore;
  const items = Array.from({ length: 30 }, (_, i) => ({
    foodId: starterFoods[0].id,
    portion: { unit: "g" as const, amount: i + 1 },
  }));
  const yieldInfo = { method: "servings" as const, amount: 3 };
  const food = recipeBasis(items, starterFoods, yieldInfo, {
    id: "curry",
    name: "ဟင်း",
    english: "Curry",
    revision: "v2",
  });
  assert.ok(food);
  const recipe = {
    id: food.id,
    name: food.name,
    english: food.english,
    items,
    yield: yieldInfo,
    food,
  };
  const save = (value: typeof recipe) =>
    writeJournal(
      db,
      uid,
      [{ collection: "recipes", id: food.id, value }],
      crypto.randomUUID(),
      true,
    );
  const read = async () =>
    readJournal((await getDocs(journalCollection(db, uid))).docs).recipes[0];
  await assertSucceeds(save(recipe));
  assert.deepEqual(await read(), recipe);
  await assertFails(
    save({
      ...recipe,
      items: items.map((row, i) =>
        i === 29 ? { ...row, portion: { ...row.portion, amount: -1 } } : row,
      ),
    }),
  );
  assert.deepEqual(await read(), recipe);
  for (const size of [7, 6, 1]) {
    const shorter = { ...recipe, items: items.slice(0, size) };
    await assertSucceeds(save(shorter));
    assert.deepEqual(await read(), shorter);
  }
});

test("all supported household equivalents remain writable and can be captured in an entry", async () => {
  const uid = crypto.randomUUID();
  const owner = environment.authenticatedContext(uid).firestore();
  const food: Food = {
    ...starterFoods[0],
    portions: {
      piece: { amount: 25, unit: "g" },
      slice: { amount: 30, unit: "g" },
      bottle: { amount: 350, unit: "ml" },
      tsp: { amount: 5, unit: "ml" },
      tbsp: { amount: 15, unit: "ml" },
      cup: { amount: 180, unit: "g" },
    },
    gramsPerMl: 1.05,
  };
  const entry = entryFor("2026-12-01", "dinner", food, {
    amount: 1,
    unit: "cup",
  });
  assert.ok(entry);
  for (const [kind, value] of [
    ["foods", food],
    ["entries", entry],
  ] as const) {
    await assert.doesNotReject(
      setDoc(doc(owner, "users", uid, "journal", `${kind}~${value.id}`), {
        kind,
        id: value.id,
        deleted: false,
        value,
        writeId: crypto.randomUUID(),
      }),
      kind,
    );
  }
});

test("write receipts are private, immutable and atomic with journal changes", async () => {
  const uid = crypto.randomUUID();
  const owner = environment.authenticatedContext(uid).firestore();
  const visitor = environment.authenticatedContext("visitor").firestore();
  const id = crypto.randomUUID();
  const path = `users/${uid}/journalReceipts/${id}`;
  const receipt = doc(owner, path);
  const goalDay = "2026-12-01";
  const goal = doc(owner, "users", uid, "journal", `goals~${goalDay}`);
  const baseline = {
    kind: "goals",
    id: goalDay,
    deleted: false,
    value: { id: goalDay, protein: 130, kcal: null },
  };
  const badWrite = writeBatch(owner);
  badWrite.set(goal, {
    ...baseline,
    value: { ...baseline.value, protein: -1 },
  });
  badWrite.set(receipt, { committedAt: serverTimestamp() });
  await assertFails(badWrite.commit());
  assert.equal((await getDoc(receipt)).exists(), false);
  assert.equal((await getDoc(goal)).exists(), false);

  const goodWrite = writeBatch(owner);
  goodWrite.set(goal, baseline);
  goodWrite.set(receipt, { committedAt: serverTimestamp() });
  await assertSucceeds(goodWrite.commit());
  assert.equal((await getDoc(receipt)).exists(), true);
  assert.equal((await getDoc(goal)).exists(), true);
  await assertFails(getDoc(doc(visitor, path)));
  await assertFails(deleteDoc(doc(visitor, path)));
  await assertFails(setDoc(receipt, { committedAt: serverTimestamp() }));
  await assertSucceeds(deleteDoc(receipt));
  assert.equal((await getDoc(goal)).exists(), true);
});

test("weekly menus and settings allow owner reads and reserve writes and receipts for the service", async () => {
  const owner = environment.authenticatedContext("menu-owner").firestore();
  const other = environment.authenticatedContext("menu-other").firestore();
  for (const path of [
    "users/menu-owner/weeklyMenus/2026-11-30",
    "users/menu-owner/settings/planning",
    "users/menu-owner/menuConnections/chatgpt",
  ]) {
    await assertSucceeds(getDoc(doc(owner, path)));
    await assertFails(getDoc(doc(other, path)));
    await assertFails(setDoc(doc(owner, path), { revision: 10 }));
    await assertFails(deleteDoc(doc(owner, path)));
  }
  await assertFails(
    getDoc(doc(owner, "users/menu-owner/weeklyMenus/2026-11-30/receipts/test")),
  );
});
