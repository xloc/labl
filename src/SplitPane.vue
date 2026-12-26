<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";

const key = "labelpress-editor-share";
const workspace = ref<HTMLDivElement>();
const width = ref(0);
const defaultShare = 50;
const preferred = ref(defaultShare);
const dragging = ref(false);
try {
  const saved = Number(localStorage.getItem(key));
  if (saved > 0 && saved < 100) preferred.value = saved;
} catch {}

const min = computed(() => (width.value ? 31000 / width.value : 0));
const max = computed(() => (width.value ? 100 - 34000 / width.value : 100));
const share = computed(() => Math.max(min.value, Math.min(max.value, preferred.value)));
let observer: ResizeObserver | undefined;
onMounted(() => {
  if (!workspace.value) return;
  observer = new ResizeObserver(([entry]) => {
    width.value = entry.contentRect.width;
  });
  observer.observe(workspace.value);
});
onUnmounted(() => observer?.disconnect());

function save() {
  try {
    localStorage.setItem(key, String(preferred.value));
  } catch {}
}
function start(event: PointerEvent) {
  if (!(event.currentTarget instanceof Element)) return;
  if (event.button !== 0 || dragging.value) return;
  event.currentTarget.setPointerCapture(event.pointerId);
  dragging.value = true;
}
function move(event: PointerEvent) {
  if (!workspace.value || !(event.currentTarget instanceof Element)) return;
  if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
  const rect = workspace.value.getBoundingClientRect();
  const next = (100 * (event.clientX - rect.left)) / rect.width;
  preferred.value = Math.min(max.value, Math.max(min.value, next));
}
function adjust(value: number | null) {
  preferred.value = value === null ? defaultShare : Math.min(max.value, Math.max(min.value, value));
  save();
}
</script>
<template>
  <div class="workspace" ref="workspace" :style="{ '--share': share + '%' }">
    <slot name="editor" />
    <div
      class="divider"
      :class="{ dragging }"
      role="separator"
      tabindex="0"
      aria-label="Editor width"
      aria-orientation="vertical"
      :aria-valuenow="Math.round(share)"
      :aria-valuemin="Math.round(min)"
      :aria-valuemax="Math.round(max)"
      title="Drag to resize · Double-click to reset"
      @pointerdown="start"
      @pointermove="move"
      @lostpointercapture="
        dragging = false;
        save();
      "
      @dblclick="adjust(null)"
      @keydown.left.prevent="adjust(share - 2)"
      @keydown.right.prevent="adjust(share + 2)"
      @keydown.home.prevent="adjust(min)"
      @keydown.end.prevent="adjust(max)"
      @keydown.enter.prevent="adjust(null)"
    />
    <slot />
  </div>
</template>
<style scoped>
.workspace {
  position: relative;
  display: grid;
  min-width: 0;
  min-height: 0;
  grid-template-columns: var(--share) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
}
.divider {
  position: absolute;
  inset: 0 auto 0 var(--share);
  width: 12px;
  transform: translateX(-50%);
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  z-index: 2;
}
.divider::before {
  content: "";
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: 2px;
  inset-block: 0;
}
.divider:is(:hover, :focus-visible, .dragging)::before {
  background: var(--accent);
}
@media (max-width: 1000px) {
  .divider {
    display: none;
  }
  .workspace {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 1fr 1fr;
  }
}
@media (max-width: 720px) {
  .workspace {
    display: contents;
  }
}
</style>
