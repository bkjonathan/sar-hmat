import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { menuTools } from "./menu-mcp.js";
import { ingredientSchema } from "./menu-templates.js";
import { usdaFood } from "./usda.js";
import { accountRef } from "./weekly-menu.js";

// USDA's details format nests each nutrient's ID.
const garlic = {
  fdcId: 169230,
  description: "Garlic, raw",
  dataType: "SR Legacy",
  foodNutrients: [
    [1008, "kcal", 149],
    [1003, "g", 6.36],
    [1005, "g", 33.06],
    [1004, "g", 0.5],
    [1079, "g", 2.1],
  ].map(([id, unitName, amount]) => ({ nutrient: { id, unitName }, amount })),
};
const searchHit = {
  fdcId: 169230,
  description: "Garlic, raw",
  foodNutrients: [
    { nutrientId: 1008, unitName: "KCAL", value: 149 },
    { nutrientId: 1003, unitName: "G", value: 6.36 },
  ],
};

/** Answers USDA requests from fixtures for the length of one test. */
function stubUsda(t) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url: String(url), key: init.headers["X-Api-Key"] });
    if (String(url).endsWith("/food/169230")) return Response.json(garlic);
    if (String(url).includes("/food/"))
      return new Response("", { status: 404 });
    return Response.json({ foods: [searchHit] });
  });
  return calls;
}

test("USDA details are read per 100 g like search results", async (t) => {
  const calls = stubUsda(t);
  assert.deepEqual(await usdaFood(169230, "key"), {
    fdcId: 169230,
    description: "Garlic, raw",
    kcal: 149,
    protein: 6.36,
    carbs: 33.06,
    fat: 0.5,
    fiber: 2.1,
    dataType: "SR Legacy",
  });
  assert.equal(await usdaFood(1, "key"), null);
  assert.equal(calls[0].key, "key");
});

test("ingredient input is checked", () => {
  const estimate = { kcal: 10, protein: 1, carbs: 2, fat: 0, fiber: null };
  assert.equal(
    ingredientSchema.parse({ name: "ငံပြာရည်", estimate }).estimate.measuredIn,
    "g",
  );
  for (const invalid of [
    { name: "x", fdcId: 1.5 },
    { name: "x", estimate: { ...estimate, kcal: -1 } },
    { name: "x", estimate: { kcal: 1 } },
    { name: "x", fdcId: 1, portions: { bowl: 200 } },
    { name: "x", fdcId: 1, portions: { cup: 0 } },
  ])
    assert.equal(ingredientSchema.safeParse(invalid).success, false);
});

async function clientFor(uid, permissions, writes = true) {
  const server = menuTools({ uid, permissions }, writes);
  const client = new Client({ name: "local-client", version: "1.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  await client.connect(a);
  return client;
}

test("USDA search is a read tool and create_ingredient a write tool", async (t) => {
  process.env.USDA_API_KEY = "key";
  t.after(() => delete process.env.USDA_API_KEY);
  stubUsda(t);
  const reader = await clientFor("alice", ["templates:read"]);
  try {
    const names = (await reader.listTools()).tools.map((tool) => tool.name);
    assert.deepEqual(names, ["find_menu_templates", "search_usda_foods"]);
    const found = await reader.callTool({
      name: "search_usda_foods",
      arguments: { query: "garlic" },
    });
    assert.equal(found.structuredContent.matches[0].fdcId, 169230);
  } finally {
    await reader.close();
  }
  const writer = await clientFor("alice", ["menu:write"]);
  try {
    const names = (await writer.listTools()).tools.map((tool) => tool.name);
    assert.ok(names.includes("create_ingredient"));
  } finally {
    await writer.close();
  }
});

test(
  "MCP clients add ingredients from USDA or an estimate",
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async (t) => {
    assert.equal(process.env.GCLOUD_PROJECT, "demo-sarhmat");
    process.env.USDA_API_KEY = "key";
    t.after(() => delete process.env.USDA_API_KEY);
    stubUsda(t);
    const uid = crypto.randomUUID();
    const owner = accountRef(uid);
    await owner.set({ timeZone: "Asia/Yangon" });
    const foods = owner.collection("foods");
    const writer = await clientFor(uid, ["templates:read", "menu:write"]);
    const call = (args) =>
      writer.callTool({ name: "create_ingredient", arguments: args });
    try {
      // The caller's numbers cannot reach the food: only the fdcId is sent.
      const garlicArgs = {
        name: "ကြက်သွန်ဖြူ",
        fdcId: 169230,
        portions: { tsp: 2.8 },
      };
      const preview = await call(garlicArgs);
      assert.equal(preview.isError, undefined, preview.content[0].text);
      assert.equal(preview.structuredContent.status, "preview");
      assert.equal(preview.structuredContent.nutrients.kcal, 149);
      assert.equal((await foods.get()).size, 0);
      const saved = await call({
        ...garlicArgs,
        confirmToken: preview.structuredContent.confirmToken,
      });
      assert.equal(saved.structuredContent.status, "saved");
      const stored = (
        await foods.doc(saved.structuredContent.foodId).get()
      ).data();
      assert.equal(stored.type, "ingredient");
      assert.equal(stored.nameEn, "Garlic, raw");
      assert.deepEqual(stored.per, { amount: 100, unit: "g" });
      assert.deepEqual(stored.nutrients, {
        kcal: 149,
        protein: 6.36,
        carbs: 33.06,
        fat: 0.5,
        fiber: 2.1,
      });
      assert.deepEqual(stored.portions, { tsp: 2.8 });
      assert.deepEqual(stored.source, {
        kind: "usda",
        detail: "USDA FoodData Central · SR Legacy · 169230",
        url: "https://fdc.nal.usda.gov/food-details/169230/nutrients",
      });
      assert.ok(stored.createdAt);

      const sauceArgs = {
        name: "ငံပြာရည်",
        nameEn: "Fish sauce",
        estimate: {
          measuredIn: "ml",
          kcal: 35,
          protein: 5,
          carbs: 4,
          fat: 0,
          fiber: null,
        },
        portions: { tbsp: 15 },
      };
      const sauce = await call(sauceArgs);
      const sauceSaved = await call({
        ...sauceArgs,
        confirmToken: sauce.structuredContent.confirmToken,
      });
      const sauceDoc = (
        await foods.doc(sauceSaved.structuredContent.foodId).get()
      ).data();
      assert.deepEqual(sauceDoc.per, { amount: 100, unit: "ml" });
      assert.deepEqual(sauceDoc.source, { kind: "ai" });
      assert.equal(sauceDoc.nutrients.fiber, null);
      assert.deepEqual(sauceSaved.structuredContent.units, ["ml", "l", "tbsp"]);

      for (const [args, code] of [
        [{ name: "x" }, /^invalid-argument/],
        [
          { name: "x", fdcId: 169230, estimate: sauceArgs.estimate },
          /^invalid-argument/,
        ],
        [{ name: "x", fdcId: 1 }, /^not-found/],
        [
          {
            name: "x",
            estimate: { ...sauceArgs.estimate, protein: 90, carbs: 50 },
          },
          /^invalid-argument/,
        ],
        [{ ...garlicArgs, fdcId: 169230 }, /^already-exists/],
      ])
        assert.match((await call(args)).content[0].text, code);
      assert.equal((await foods.get()).size, 2);
    } finally {
      await writer.close();
    }
  },
);
