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
  catalogueQuery,
  entriesQuery,
  journalCollection,
  readJournal,
  writeJournal,
} from "../src/data/firestore-journal.ts";
import { starterFoods } from "../src/domain/catalogue.ts";
import { entryFor, type Mutation } from "../src/domain/journal.ts";
import type { Food } from "../src/domain/nutrition.ts";
import { recipeBasis } from "../src/domain/plans.ts";

let environment: RulesTestEnvironment;
const projectId = "demo-sarhmat";
const validationUid = crypto.randomUUID();

function metadata(revision = 1, previousWriteId: string | null = null) {
  return {
    schemaVersion: 2,
    revision,
    previousWriteId,
    writeId: crypto.randomUUID(),
    updatedAt: serverTimestamp(),
  };
}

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
  const path = `users/alice/entries/${entry.id}`;
  const record = {
    ...metadata(),
    date: entry.date,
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
    setDoc(doc(alice, path), {
      ...metadata(2, record.writeId),
      date: entry.date,
      kind: "entries",
      id: entry.id,
      deleted: true,
      deletedAt: serverTimestamp(),
    }),
  );
  assert.equal((await getDoc(doc(alice, path))).data()?.deleted, true);
  await assertFails(deleteDoc(doc(alice, path)));
});

test("ownership does not bypass validation and an invalid batch applies none of its mutations", async () => {
  const alice = environment.authenticatedContext(validationUid).firestore();
  const day = "2026-12-01";
  const goal = doc(alice, "users", validationUid, "journal", `goals~${day}`);
  const valid = {
    ...metadata(),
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
    ...metadata(),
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
  const uid = crypto.randomUUID();
  const alice = environment.authenticatedContext(uid).firestore();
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
  const records: Mutation[] = [
    { collection: "foods", id: food.id, value: food },
    {
      collection: "preferences",
      id: "display",
      value: { id: "display", protein: 1, kcal: 2 },
    },
    {
      collection: "meals",
      id: "meal",
      value: { id: "meal", name: "Breakfast", items },
    },
    {
      collection: "recipes",
      id,
      value: { id, name: "recipe", items, yield: yieldInfo, food: basis },
    },
  ];
  for (const record of records) {
    const db = doc(alice, "probe/example").firestore;
    await assert.doesNotReject(
      writeJournal(db, uid, [record], crypto.randomUUID(), false),
      record.collection,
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
  const save = async (value: typeof recipe) => {
    const parent = await getDoc(
      doc(journalCollection(db, uid), "recipes~curry"),
    );
    return writeJournal(
      db,
      uid,
      [{ collection: "recipes", id: food.id, value }],
      crypto.randomUUID(),
      true,
      parent.exists()
        ? {
            "recipes~curry": {
              revision: parent.get("revision"),
              writeId: parent.get("writeId"),
            },
          }
        : {},
    );
  };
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
      setDoc(
        doc(
          owner,
          "users",
          uid,
          kind === "entries" ? "entries" : "journal",
          kind === "entries" ? value.id : `${kind}~${value.id}`,
        ),
        {
          ...metadata(),
          ...(kind === "entries" && { date: entry.date }),
          kind,
          id: value.id,
          deleted: false,
          value,
          writeId: crypto.randomUUID(),
        },
      ),
      kind,
    );
  }
});

test("only the service can create, change or delete receipts", async () => {
  const uid = crypto.randomUUID();
  const owner = environment.authenticatedContext(uid).firestore();
  const other = environment.authenticatedContext("other").firestore();
  const path = `users/${uid}/journalReceipts/write`;
  const receipt = doc(owner, path);
  await assertFails(setDoc(receipt, { committedAt: serverTimestamp() }));
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), path), {
      committedAt: serverTimestamp(),
    });
  });
  await assertSucceeds(getDoc(receipt));
  await assertFails(setDoc(receipt, { changed: true }));
  await assertFails(deleteDoc(receipt));
  await assertFails(getDoc(doc(other, path)));
});

test("bounded diary reads and revision checks protect concurrent edits", async () => {
  const uid = crypto.randomUUID();
  const db = doc(
    environment.authenticatedContext(uid).firestore(),
    "probe/example",
  ).firestore;
  const newest = entryFor("2026-12-02", "lunch", starterFoods[0], {
    amount: 100,
    unit: "g",
  });
  assert.ok(newest);
  const dates = ["2026-11-02", "2026-11-03", newest.date, "2026-12-03"];
  await writeJournal(
    db,
    uid,
    dates.map((date) => ({
      collection: "entries",
      id: date,
      value: { ...newest, id: date, date },
    })),
    "initial",
    true,
  );
  assert.deepEqual(
    (await getDocs(entriesQuery(db, uid, newest.date))).docs.map((d) => d.id),
    dates.slice(1, 3),
  );
  assert.equal((await getDocs(catalogueQuery(db, uid))).empty, true);
  const base = {
    [`entries~${newest.date}`]: {
      revision: 1,
      writeId: "initial",
      date: newest.date,
    },
  };
  const edit = {
    collection: "entries" as const,
    id: newest.date,
    value: { ...newest, id: newest.date },
  };
  await assertSucceeds(writeJournal(db, uid, [edit], "winner", false, base));
  await assertFails(writeJournal(db, uid, [edit], "older", false, base));
  await assertFails(
    writeJournal(
      db,
      uid,
      [{ collection: "entries", id: newest.date }],
      "older-delete",
      false,
      base,
    ),
  );
  assert.equal(
    (await getDoc(doc(db, "users", uid, "entries", newest.date))).get(
      "writeId",
    ),
    "winner",
  );
});

test("weekly menus and settings allow owner reads and reserve writes and receipts for the service", async () => {
  const owner = environment.authenticatedContext("menu-owner").firestore();
  const other = environment.authenticatedContext("menu-other").firestore();
  for (const path of [
    "users/menu-owner/weeklyMenus/2026-11-30",
    "users/menu-owner/settings/planning",
    "users/menu-owner/settings/ai",
  ]) {
    await assertSucceeds(getDoc(doc(owner, path)));
    await assertFails(getDoc(doc(other, path)));
    await assertFails(setDoc(doc(owner, path), { revision: 10 }));
    await assertFails(deleteDoc(doc(owner, path)));
  }
  for (const path of [
    "users/menu-owner/menuConnections/chatgpt",
    "oauthGrants/grant-id",
    "accountDeletions/menu-owner",
    "menuOAuthTokens/token-id",
    // Sealed Gemini keys, PIN grants and the shared PIN guard stay server-only.
    "users/menu-owner/private/geminiKey",
    "users/menu-owner/private/aiAccess",
    "users/menu-owner/settings/other",
    "aiAccessGuard/pin",
    // The removed public catalogue rule must not grant reads any more.
    "catalogue/rice",
  ]) {
    for (const client of [owner, other]) {
      await assertFails(getDoc(doc(client, path)));
      await assertFails(setDoc(doc(client, path), { connected: true }));
      await assertFails(deleteDoc(doc(client, path)));
    }
  }
  await assertFails(
    getDoc(doc(owner, "users/menu-owner/weeklyMenus/2026-11-30/receipts/test")),
  );
});

test("entry snapshots validate every nutrient and household conversion, including unused ones", async () => {
  const uid = crypto.randomUUID();
  const db = doc(
    environment.authenticatedContext(uid).firestore(),
    "probe/example",
  ).firestore;
  const food = {
    ...starterFoods[0],
    aliases: ["a", "b", "c", "d", "e", "f"],
    gramsPerMl: 1.05,
    portions: {
      piece: { amount: 9, unit: "g" as const },
      slice: { amount: 10, unit: "g" as const },
      serving: { amount: 12, unit: "g" as const },
      cup: { amount: 100, unit: "g" as const },
      tbsp: { amount: 8, unit: "g" as const },
      tsp: { amount: 3, unit: "g" as const },
      bottle: { amount: 15, unit: "g" as const },
    },
  };
  const entry = entryFor("2026-12-01", "dinner", food, {
    amount: 1,
    unit: "cup",
  });
  assert.ok(entry);
  await assertSucceeds(
    writeJournal(
      db,
      uid,
      [{ collection: "foods", id: food.id, value: food }],
      crypto.randomUUID(),
      false,
    ),
  );
  const firstId = crypto.randomUUID();
  const save = (value: typeof entry, writeId = crypto.randomUUID()) =>
    writeJournal(
      db,
      uid,
      [{ collection: "entries", id: value.id, value }],
      writeId,
      true,
    );
  entry.savedMealId = "lunch";
  await assertSucceeds(save(entry, firstId));
  await assertSucceeds(
    writeJournal(
      db,
      uid,
      [{ collection: "entries", id: entry.id, value: entry }],
      crypto.randomUUID(),
      true,
      {
        [`entries~${entry.id}`]: {
          revision: 1,
          writeId: firstId,
          date: entry.date,
        },
      },
    ),
  );
  await assertFails(
    save({
      ...entry,
      id: crypto.randomUUID(),
      food: {
        ...entry.food,
        portions: { ...food.portions, tbsp: { amount: -5, unit: "g" } },
      },
    }),
  );
  await assertFails(
    save({
      ...entry,
      id: crypto.randomUUID(),
      calculation: {
        ...entry.calculation,
        nutrients: {
          ...entry.calculation.nutrients,
          carbs: "1" as unknown as number,
        },
      },
    }),
  );
  await assertFails(
    save({
      ...entry,
      id: crypto.randomUUID(),
      calculation: {
        ...entry.calculation,
        nutrients: { ...entry.calculation.nutrients, fat: -1 },
      },
    }),
  );
});
