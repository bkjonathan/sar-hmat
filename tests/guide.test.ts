import assert from "node:assert/strict";
import { test } from "node:test";
import { type GuideBlock, guideDocuments } from "../src/guide/content.ts";
import { messages } from "../src/i18n/messages.ts";

const shape = (block: GuideBlock) =>
  "items" in block ? `${block.type}×${block.items.length}` : block.type;

test("both languages have the same sections and block shapes", () => {
  const { en, my } = guideDocuments;
  assert.deepEqual(
    my.sections.map((section) => section.id),
    en.sections.map((section) => section.id),
  );
  en.sections.forEach((section, index) => {
    assert.deepEqual(
      my.sections[index].blocks.map(shape),
      section.blocks.map(shape),
      section.id,
    );
  });
});

test("in-page links point at a section", () => {
  for (const guide of Object.values(guideDocuments)) {
    const ids = new Set(guide.sections.map((section) => section.id));
    const text = JSON.stringify(guide.sections);
    for (const [, target] of text.matchAll(/\]\(#([\w-]+)\)/g))
      assert.ok(ids.has(target), `#${target}`);
  }
});

test("list items are unique within a block, so they can be keys", () => {
  for (const guide of Object.values(guideDocuments))
    for (const section of guide.sections) {
      const keys = section.blocks.map(
        (block) =>
          `${block.type}:${"text" in block ? block.text : block.items[0]}`,
      );
      assert.equal(new Set(keys).size, keys.length, section.id);
      for (const block of section.blocks)
        if ("items" in block)
          assert.equal(new Set(block.items).size, block.items.length);
    }
});

test("button names quoted in the guide match the app's wording", () => {
  // Spot-check that key button names match the app's own wording.
  const english = new Set(Object.values(messages).map((m) => m.en));
  for (const name of [
    "Set up starter foods",
    "Add them",
    "Save entry",
    "Save goals",
    "Update now",
    "Fill with AI",
    "Fill from recipe text with AI",
    "Remove from Foods",
    "Log this meal",
    "Continue with Google",
    "Confirm with Google and delete",
  ])
    assert.ok(english.has(name), name);
});

test("tab titles match the guide and legal pages", async () => {
  const { pageTitles } = await import("../src/i18n/messages.ts");
  const { legalDocuments } = await import("../src/legal/documents.ts");
  for (const language of ["my", "en"] as const) {
    assert.equal(
      pageTitles["/guide"][language],
      guideDocuments[language].title,
    );
    assert.equal(
      pageTitles["/privacy"][language],
      legalDocuments.privacy[language].title,
    );
    assert.equal(
      pageTitles["/terms"][language],
      legalDocuments.terms[language].title,
    );
  }
});
