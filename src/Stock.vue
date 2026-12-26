<script setup lang="ts">
import { ref, computed, nextTick } from "vue";
import { collections, name, type StockItem } from "./paper.ts";
import Icon from "./Icon.vue";
const stock = defineModel<string>({ required: true });
const emit = defineEmits<{ choose: [item: StockItem] }>();
const dialog = ref<HTMLDialogElement>(),
  query = ref(""),
  field = ref<HTMLInputElement>();
const items = collections.flatMap((c) => c.items);
const quick = [
  [40, 20],
  [40, 30],
  [50, 30],
  [50, 70],
]
  .map(([w, h]) => items.find((i) => i[0] === w && i[1] === h))
  .filter((item) => item !== undefined);
const shape = ([w, h, type]: StockItem) => ({
  width: Math.min(48, (32 * w) / h) + "px",
  height: Math.min(32, (48 * h) / w) + "px",
  borderRadius: type === "Round" ? "50%" : "3px",
});
const normalize = (s: string) => s.toLowerCase().replace(/[×x*\s·]/g, "");
const groups = computed(() =>
  collections
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => normalize(name(item)).includes(normalize(query.value))),
    }))
    .filter((g) => g.items.length),
);
function choose(item: StockItem) {
  stock.value = name(item);
  emit("choose", item);
  dialog.value?.close();
}
async function browse() {
  query.value = "";
  dialog.value?.showModal();
  await nextTick();
  field.value?.focus();
}
</script>
<template>
  <div class="flex items-center justify-between">
    <h2>Label stock</h2>
    <button class="link" @click="browse">Browse all ↗</button>
  </div>
  <div class="quick">
    <button
      v-for="item in quick"
      :key="name(item)"
      :aria-pressed="stock === name(item)"
      :aria-label="name(item)"
      @click="choose(item)"
    >
      <span class="shape"><i :style="shape(item)"></i></span>{{ item[0] }} × {{ item[1] }}
    </button>
  </div>
  <button class="current" @click="browse">
    <Icon name="tag" />{{ stock === "Custom" ? "Custom size" : stock
    }}<span class="ml-auto">⌄</span>
  </button>
  <dialog ref="dialog" aria-label="Label stock" @click.self="dialog?.close()">
    <div class="p-6">
      <div class="flex justify-between items-center mb-4">
        <h2>Choose label stock</h2>
        <button aria-label="Close" @click="dialog?.close()"><Icon name="close" /></button>
      </div>
      <input
        ref="field"
        v-model="query"
        type="search"
        placeholder="Search dimensions or type, e.g. 40x20"
        aria-label="Search stock"
      />
      <p v-if="!groups.length" class="my-6">No matches. Edit width and height for a custom size.</p>
      <section v-for="group in groups" :key="group.title">
        <a class="block mt-5 text-xs" :href="group.url" target="_blank" rel="noopener"
          >{{ group.title }} ↗</a
        >
        <div class="gallery">
          <button
            v-for="item in group.items"
            :key="name(item)"
            :aria-pressed="stock === name(item)"
            @click="choose(item)"
          >
            <span class="shape"><i :style="shape(item)"></i></span>
            {{ item[0] }} × {{ item[1] }} mm<small>{{ item[2] }}</small>
          </button>
        </div>
      </section>
    </div>
  </dialog>
</template>
<style scoped>
.quick,
.gallery {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin: 14px 0 10px;
}
.quick button,
.gallery button {
  flex-direction: column;
  gap: 5px;
  font-size: 11px;
  padding: 10px 0;
  background: var(--wash);
  border: 1px solid transparent;
  border-radius: 8px;
  font-variant-numeric: tabular-nums;
}
button[aria-pressed="true"],
button[aria-pressed]:hover {
  background: var(--tint);
  border-color: var(--accent);
  color: var(--accent);
}
.shape {
  height: 34px;
  display: grid;
  place-items: center;
}
.shape i {
  display: block;
  border: 1.4px solid currentColor;
  background: white;
  box-shadow: 0 2px 2px #18202410;
}
.current {
  width: 100%;
  font-size: 12px;
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 10px;
}
dialog {
  border: 0;
  border-radius: 16px;
  width: min(94vw, 680px);
  margin: auto;
  color: inherit;
  background: white;
  box-shadow: 0 24px 80px #18202430;
}
dialog::backdrop {
  background: #16212355;
}
.gallery {
  grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
}
.gallery button {
  font-size: 13px;
}
small,
a {
  color: var(--muted);
}
</style>
