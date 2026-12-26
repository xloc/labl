import test from "node:test";
import assert from "node:assert/strict";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { compileFiles } from "./src/compiler.ts";
import { validateName, wrapLabel, targets, type Files } from "./src/files.ts";
import { printCss } from "./src/units.ts";
import { sample } from "./src/paper.ts";
import { code128, barcode, qr } from "./src/codes.ts";
import { propsOf, suggestions } from "./src/suggest.ts";
import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";

// Only execute test fixtures here. The real application runs user modules in a sandbox.
async function renderFixture(files: Files) {
  const { modules, registry, entry } = await compileFiles(files, "Labels.vue");
  function url(name: string): string {
    const source = modules[name].replace(
      /from (['"])(vue|file\/[^'"]+|template\/[^'"]+)\1/g,
      (_, _quote: string, spec: string) =>
        "from " +
        JSON.stringify(
          spec === "vue" ? import.meta.resolve("vue") : url(spec.replace(/^file\//, "")),
        ),
    );
    return "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  }
  const app = createSSRApp((await import(url(entry))).default);
  app.component("labl", (_, ctx) => h("article", ctx.slots.default?.()));
  for (const [key, file] of Object.entries(registry))
    app.component(key, (await import(url(file))).default);
  return renderToString(app);
}
test("migration retains the coffee design as a single label", async () => {
  const html = await renderFixture({ "Labels.vue": wrapLabel(sample) });
  assert.match(html, /<article>.*Ethiopia.*<\/article>/s);
});
test("flat auto-registration, TS props and explicit JSON data", async () => {
  const html = await renderFixture({
    "Labels.vue":
      '<script setup lang="ts">import rows from "./rows.json"; const values:string[]=rows</script><template><CoffeeLabel v-for="item in values" :text="item"/></template>',
    "rows.json": '["First","Second"]',
    "CoffeeLabel.vue":
      '<script setup lang="ts">defineProps<{text:string}>()</script><template><labl>{{text}}</labl></template>',
    "Broken.vue": "<template>",
  });
  assert.match(html, /<article>First<\/article><article>Second<\/article>/);
});
test("a TypeScript label imports both TS and JS helpers", async () => {
  const html = await renderFixture({
    "Labels.vue": `<script setup lang="ts">
      import { format } from "./format.ts"
      import { count } from "./data.js"
    </script>
    <template><labl>{{ format(count) }}</labl></template>`,
    "format.ts": 'export const format = (n: number): string => n + " bags"',
    "data.js": "export const count = 3",
  });
  assert.match(html, /<article>3 bags<\/article>/);
});

test("explicit imports, slots and standard options API", async () => {
  const html = await renderFixture({
    "Labels.vue":
      '<script setup>import Card from "./Coffee.vue"</script><template><Card>slot</Card></template>',
    "Coffee.vue":
      '<script>export default {data(){return {title:"Tea"}}}</script><template><labl>{{title}}<slot/></labl></template>',
  });
  assert.match(html, /Tea.*slot/);
});
test("ordinary content has no print boundary", async () => {
  assert.equal(
    await renderFixture({ "Labels.vue": "<template><div>Only a component</div></template>" }),
    "<div>Only a component</div>",
  );
});
test("compiler diagnostics identify the file", async () => {
  await assert.rejects(
    compileFiles({ "Broken.vue": "<template><div></template>" }, "Broken.vue"),
    /Broken.vue/,
  );
  assert.throws(() => validateName("Label.vue", {}));
  assert.throws(() => validateName("labl.vue", {}));
  assert.throws(() => validateName("coffee.vue", { "Coffee.vue": "" }));
});
test("selection preserves document order and prints each instance once", () => {
  assert.deepEqual(targets(["A", "B", "C"], [2, 0]), ["A", "C"]);
  assert.deepEqual(targets(["A", "B"], [1]), ["B"]);
  assert.deepEqual(targets(["A", "A"], []), ["A", "A"]);
});
test("code paths use integer dots and Code 128 check digit", () => {
  assert.deepEqual(code128("AB"), [104, 33, 34, 102, 106]);
  assert.ok(barcode("AB", "20mm", "5mm").path.startsWith("M"));
  const matrix = qr("咖啡", "12mm");
  assert.equal(matrix.width, 142);
  assert.doesNotMatch(matrix.path, /\./);
  assert.throws(() => qr("ABC", 16));
});
test("prop suggestions include typed defaults and Options API declarations", () => {
  assert.deepEqual(
    propsOf(`<script setup lang="ts">
      const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 12 })
    </script>`),
    ["name", "size"],
  );
  assert.deepEqual(
    propsOf('<script>export default { props: { sku: String, "pack-size": Number } }</script>'),
    ["sku", "pack-size"],
  );
});

test("contextual component, prop, class and file completions", () => {
  const files = { "Labels.vue": "", "Card.vue": '<script setup>defineProps(["weight"])</script>' };
  assert.deepEqual(propsOf(files["Card.vue"]), ["weight"]);
  for (const [doc, label] of [
    ["<la", "labl"],
    ["<labl ro", "rotate"],
    ["<Ca", "Card"],
    ["<Card we", "weight"],
    ['<div class="te', "text-sm"],
    ['import Card from "./', "Card.vue"],
  ]) {
    const source = suggestions(files, "Labels.vue", ["text-sm"]);
    const result = source(new CompletionContext(EditorState.create({ doc }), doc.length, true));
    assert.ok(
      result?.options.some((o) => o.label === label),
      doc,
    );
  }
});
test("scoped CSS respects physical units even without a trailing semicolon", () => {
  assert.equal(
    printCss(".card[data-v-a] { padding: 2.54cm; width: 1in }"),
    ".card[data-v-a] { padding: 300px; width: 300px }",
  );
});

test("repeated instances render independently and preserve order", async () => {
  const html = await renderFixture({
    "Labels.vue": '<template><labl v-for="n in 3" :key="n">{{ n }}</labl></template>',
  });
  assert.match(html, /<article>1<\/article><article>2<\/article><article>3<\/article>/);
});
