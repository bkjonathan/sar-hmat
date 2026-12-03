import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { menuTools } from "./menu-mcp.js";
import { partId } from "./plan-parts.js";
import {
  accountRef,
  applyChanges,
  describeSlots,
  setMenuZone,
  updateMenu,
  validateUpdate,
} from "./weekly-menu.js";

const weekStart = "2026-11-30";
const lunch = { date: "2026-12-02", meal: "lunch" };
const dinner = { date: "2026-12-03", meal: "dinner" };
const dish = { kind: "dish", name: "မုန့်ဟင်းခါး" };
function request(changes, revision = 0) {
  return {
    weekStart,
    changes,
    expectedRevision: revision,
    requestId: crypto.randomUUID(),
  };
}
const set = { ...lunch, op: "set", content: dish };
test("apply set, explicit clear and swap without touching unrelated slots", () => {
  const previous = { "2026-12-04_breakfast": dish };
  const changes = [
    set,
    { ...lunch, op: "swap", with: dinner },
    { ...lunch, op: "clear" },
  ];
  const update = validateUpdate(request(changes));
  assert.deepEqual(applyChanges(previous, update.changes, new Map()), {
    ...previous,
    "2026-12-03_dinner": dish,
  });
  assert.deepEqual(Object.keys(previous), ["2026-12-04_breakfast"]);
  for (const invalid of [
    { ...set, date: "2026-12-07" },
    { ...set, date: "2026-11-31" },
    { ...set, content: { kind: "dish", name: " " } },
    {
      ...set,
      content: {
        kind: "recipe",
        templateId: "r",
        portion: { amount: 0, unit: "g" },
      },
    },
  ]) {
    assert.throws(() => validateUpdate(request([invalid])));
  }
});
async function clientFor(uid, permissions, writes = true) {
  const server = menuTools({ uid, permissions }, writes);
  const client = new Client({ name: "local-client", version: "1.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  await client.connect(a);
  return client;
}
test("read-only grants and disabled pilot writes omit the write tool", async () => {
  for (const [permissions, writes] of [
    [["menu:read"], true],
    [["menu:read", "menu:write"], false],
  ]) {
    const client = await clientFor("alice", permissions, writes);
    try {
      assert.deepEqual(
        (await client.listTools()).tools.map((t) => t.name),
        ["get_week_menu"],
      );
    } finally {
      await client.close();
    }
  }
});
test(
  "two MCP clients share a menu, tolerate retries and isolate another account",
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async () => {
    // Guard against ever writing fixtures to a deployed project.
    assert.equal(process.env.GCLOUD_PROJECT, "demo-sarhmat");
    const uid = crypto.randomUUID();
    const owner = accountRef(uid);
    await setMenuZone(uid, { timeZone: "Asia/Bangkok" });
    const template = owner.collection("journal").doc("meals~lunch");
    await template.set({
      kind: "meals",
      id: "lunch",
      deleted: false,
      value: {
        id: "lunch",
        name: "Rice and egg",
        items: [{ foodId: "rice", portion: { amount: 100, unit: "g" } }],
      },
    });
    const rows = Array.from({ length: 7 }, (_, i) => ({
      foodId: "rice",
      portion: { amount: i + 1, unit: "g" },
    }));
    const journal = owner.collection("journal");
    const batch = owner.firestore.batch();
    const writeId = crypto.randomUUID();
    const parent = "meals~dinner";
    batch.set(journal.doc(parent), {
      kind: "meals",
      id: "dinner",
      deleted: false,
      writeId,
      partCount: 2,
      value: {
        id: "dinner",
        name: "ညစာအတွဲ",
        english: "Dinner sampler",
        items: [],
      },
    });
    for (const index of [1, 2])
      batch.set(journal.doc(partId(parent, index)), {
        parent,
        index,
        writeId,
        items: rows.slice((index - 1) * 6, index * 6),
      });
    await batch.commit();
    const writer = await clientFor(uid, [
      "templates:read",
      "menu:read",
      "menu:write",
    ]);
    const reader = await clientFor(uid, ["menu:read"]);
    try {
      const templates = await writer.callTool({
        name: "find_menu_templates",
        arguments: { query: "egg" },
      });
      assert.equal(templates.structuredContent.matches[0].id, "lunch");
      const bilingual = await writer.callTool({
        name: "find_menu_templates",
        arguments: { query: "sampler" },
      });
      assert.deepEqual(bilingual.structuredContent.matches[0].portions, rows);
      const first = request([
        set,
        {
          ...dinner,
          op: "set",
          content: { kind: "meal", templateId: "lunch" },
        },
      ]);
      const save = () =>
        writer.callTool({ name: "update_week_menu", arguments: first });
      assert.equal((await save()).structuredContent.revision, 1);
      const swap = request([{ ...lunch, op: "swap", with: dinner }], 1);
      const competing = request([{ ...dinner, op: "clear" }], 1);
      const attempts = await Promise.allSettled([
        updateMenu(uid, swap),
        updateMenu(uid, competing),
      ]);
      assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(
        attempts.find((r) => r.status === "rejected").reason.code,
        "aborted",
      );
      assert.equal((await save()).structuredContent.revision, 1);
      await assert.rejects(updateMenu(uid, { ...first, changes: [set] }), {
        code: "already-exists",
      });
      const read = await reader.callTool({
        name: "get_week_menu",
        arguments: { weekStart },
      });
      assert.equal(read.structuredContent.revision, 2);
      await template.set({ deleted: true });
      const mark = request(
        [
          {
            ...dinner,
            op: "set",
            content: { kind: "meal", templateId: "lunch" },
          },
        ],
        2,
      );
      await assert.rejects(updateMenu(uid, mark), {
        code: "failed-precondition",
      });
      await assert.rejects(
        updateMenu(crypto.randomUUID(), { ...mark, expectedRevision: 0 }),
        { code: "failed-precondition" },
      );
      assert.equal(
        (await owner.collection("weeklyMenus").doc(weekStart).get()).get(
          "revision",
        ),
        2,
      );
    } finally {
      await reader.close();
      await writer.close();
    }
  },
);

test("linked slots display current names and unavailable status; recipe servings have a distinct unit", () => {
  const templates = new Map([
    ["recipes~curry", { name: "Curry", yield: { method: "servings" } }],
  ]);
  const change = {
    ...lunch,
    op: "set",
    content: {
      kind: "recipe",
      templateId: "curry",
      portion: { amount: 1, unit: "piece" },
    },
  };
  const stored = applyChanges({}, [change], templates);
  assert.deepEqual(stored["2026-12-02_lunch"], {
    kind: "recipe",
    templateId: "curry",
    portion: { amount: 1, unit: "serving" },
  });
  templates.get("recipes~curry").name = "Renamed curry";
  assert.equal(
    describeSlots(stored, templates)["2026-12-02_lunch"][0].name,
    "Renamed curry",
  );
  templates.clear();
  assert.equal(
    describeSlots(stored, templates)["2026-12-02_lunch"][0].unavailable,
    true,
  );
});

test("a meal holds up to four items that can be added, replaced, removed and swapped together", () => {
  const rice = { kind: "dish", name: "ထမင်း" };
  const curry = { kind: "dish", name: "ကြက်သားဟင်း" };
  const soup = { kind: "dish", name: "ဟင်းချို" };
  const add = (content) => ({ ...lunch, op: "add", content });
  let slots = applyChanges(
    { "2026-12-02_lunch": dish },
    validateUpdate(request([add(rice), add(curry)])).changes,
    new Map(),
  );
  assert.deepEqual(slots["2026-12-02_lunch"], [dish, rice, curry]);
  slots = applyChanges(
    slots,
    [
      { ...lunch, op: "set", index: 0, content: soup },
      { ...lunch, op: "remove", index: 1 },
      { ...lunch, op: "swap", with: dinner },
    ],
    new Map(),
  );
  assert.equal(slots["2026-12-02_lunch"], undefined);
  assert.deepEqual(slots["2026-12-03_dinner"], [soup, curry]);
  // Removing down to one item stores it in the original single-item form.
  slots = applyChanges(
    slots,
    [{ ...dinner, op: "remove", index: 0 }],
    new Map(),
  );
  assert.deepEqual(slots["2026-12-03_dinner"], curry);
  assert.deepEqual(describeSlots(slots, new Map())["2026-12-03_dinner"], [
    curry,
  ]);
  const full = { "2026-12-02_lunch": [dish, rice, curry, soup] };
  assert.throws(() => applyChanges(full, [add(rice)], new Map()), {
    code: "failed-precondition",
  });
  for (const change of [
    { ...dinner, op: "remove", index: 0 },
    { ...dinner, op: "set", index: 0, content: rice },
  ])
    assert.throws(() => applyChanges({}, [change], new Map()), {
      code: "failed-precondition",
    });
  assert.throws(() =>
    validateUpdate(request([{ ...lunch, op: "remove", index: 4 }])),
  );
});
