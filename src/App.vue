<script setup lang="ts">
import Icon from "./Icon.vue";
import SplitPane from "./SplitPane.vue";
import FilePanel from "./FilePanel.vue";
import { useWorkspace } from "./workspace.ts";
import { usePreview, type Dimension } from "./usePreview.ts";
import Stock from "./Stock.vue";
import { at300dpi } from "./png.ts";
import { computed, ref, shallowRef, watch, type Ref } from "vue";
import { collections, name, type StockItem } from "./paper.ts";
import { dots, millimeters } from "./units.ts";
import { connect, type Printer } from "./printer.ts";
import { errorMessage } from "./errors.ts";

const key = "labelpress-v1";
let saved: { html?: string; width?: number; height?: number; stock?: string } = {};
try {
  saved = JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
} catch {}
const workspace = useWorkspace(saved);
const { entry } = workspace;
const width = ref<Dimension>(saved.width ?? 50),
  height = ref<Dimension>(saved.height ?? 30);
const units = ref("mm");
const stock = ref(saved.stock ?? name(collections[0].items[0]));
const densityHelp = ref(false);
const density = ref(3),
  busy = ref(""),
  printer = shallowRef<Printer | null>(null);
const message = ref("");
const { pages, ready, chosen, selected, error, updating } = usePreview(
  workspace,
  width,
  height,
  stock,
);
const round = computed(() => stock.value.endsWith("Round"));
const area = computed(() => Math.min(Number(width.value), 48));
const margin = computed(() => +(Math.max(Number(width.value) - 48, 0) / 2).toFixed(3));
function dimension(source: Ref<Dimension>, min: number, max: number) {
  return computed<Dimension>({
    get: () => (units.value === "mm" || source.value === "" ? source.value : dots(source.value)),
    set: (value) => {
      stock.value = "Custom";
      source.value =
        units.value === "mm" || value === ""
          ? value
          : value === dots(min)
            ? min
            : value === dots(max)
              ? max
              : +millimeters(value).toFixed(6);
    },
  });
}
const inputWidth = dimension(width, 20, 50),
  inputHeight = dimension(height, 8, 350);
const zoom = ref(100),
  showLog = ref(false),
  guides = ref(true);
function choose([w, h]: StockItem) {
  width.value = w;
  height.value = h;
  zoom.value = 100;
}
watch([width, height, stock], ([width, height, stock]) => {
  if (width !== "" && height !== "" && width >= 20 && width <= 50 && height >= 8 && height <= 350) {
    try {
      localStorage.setItem(key, JSON.stringify({ ...saved, width, height, stock }));
    } catch {}
  }
});
const history = ref<string[]>([]);
function log(text: string) {
  const line = new Date().toLocaleTimeString() + " " + text;
  console.info("[labl]", line);
  history.value = [line, ...history.value.slice(0, 99)];
}
async function action(print = false) {
  log(print ? "Print clicked" : printer.value ? "Disconnecting" : "Selecting printer");
  busy.value = print ? "Printing…" : "Connecting…";
  message.value = "";
  try {
    if (print) {
      const batch = [...chosen.value];
      const setting = density.value;
      for (const [i, page] of batch.entries()) {
        busy.value = "Printing " + (i + 1) + " / " + batch.length;
        try {
          if (!printer.value) throw Error("Printer disconnected.");
          await printer.value.print(page.bitmap, setting, 1);
        } catch (e) {
          throw Error("Stopped at " + (i + 1) + " of " + batch.length + ". " + errorMessage(e));
        }
      }
      message.value = "Print complete.";
      log(message.value);
    } else if (printer.value) {
      printer.value.disconnect();
      printer.value = null;
    } else
      printer.value = await connect(() => {
        printer.value = null;
        if (!busy.value) message.value = "Printer disconnected.";
      }, log);
  } catch (e) {
    message.value = errorMessage(e);
    log((e instanceof Error ? e.name : "Error") + " · " + message.value);
  } finally {
    busy.value = "";
  }
}
function download(index = 0) {
  const a = document.createElement("a");
  a.href = at300dpi(pages.value[index].url);
  a.download =
    entry.value.slice(0, -4) +
    "-" +
    (index + 1) +
    "-" +
    width.value +
    "x" +
    height.value +
    "mm.png";
  a.click();
}
</script>
<template>
  <main>
    <aside>
      <header>
        <div class="brand">
          <img src="../design/peel-r24.svg?inline" width="24" height="23" alt="" />
          labl
        </div>
        <div class="device">
          <div>
            <strong>NIIMBOT B1 Pro</strong>
            <span role="status"
              ><i :class="{ on: printer }"></i
              >{{ printer ? "Connected" : busy === "Connecting…" ? busy : "Not connected" }}</span
            >
          </div>
          <button :disabled="!!busy" @click="action()">
            <Icon name="bluetooth" />{{ printer ? "Disconnect" : "Connect" }}
          </button>
        </div>
      </header>
      <section>
        <Stock v-model="stock" @choose="choose" />
        <div class="flex items-center justify-between mt-6">
          <h2>Dimensions</h2>
          <div class="switch">
            <button
              v-for="u in ['mm', 'px']"
              :key="u"
              :aria-pressed="units === u"
              @click="units = u"
            >
              {{ u }}
            </button>
          </div>
        </div>
        <div class="pair">
          <label
            >Width<input type="number" v-model="inputWidth" :step="units === 'mm' ? 'any' : 1"
          /></label>
          <label
            >Height<input type="number" v-model="inputHeight" :step="units === 'mm' ? 'any' : 1"
          /></label>
        </div>
        <div class="note" v-if="!error">
          Print area <strong>{{ dots(area) }} × {{ dots(Number(height)) }} px</strong>
          <p v-if="margin">{{ margin }} mm margin on each side</p>
        </div>
      </section>
      <section>
        <h2>Print settings</h2>
        <div class="row">
          <div class="density-label">
            <label for="density">Density</label>
            <button
              type="button"
              aria-label="About print density"
              aria-describedby="density-tip"
              @mouseenter="densityHelp = true"
              @mouseleave="densityHelp = false"
              @focus="densityHelp = true"
              @click="densityHelp = true"
              @blur="densityHelp = false"
              @keydown.esc="densityHelp = false"
            >
              ?
            </button>
            <span v-show="densityHelp" id="density-tip" role="tooltip">
              Higher settings make the print darker. Start at 3 (Normal). Lower it if fine lines
              blur. Preview and PNG exports stay the same.
            </span>
          </div>
          <select id="density" v-model="density">
            <option v-for="n in 5" :value="n" :key="n">
              {{ n }} {{ n === 3 ? "· Normal" : "" }}
            </option>
          </select>
        </div>
        <button
          class="primary"
          @click="action(true)"
          :disabled="!printer || !!busy || !ready || chosen.some((p) => !p.ink)"
        >
          <Icon name="print" />{{
            busy.startsWith("Printing")
              ? busy
              : selected.length
                ? "Print selected (" + selected.length + ")"
                : pages.length > 1
                  ? "Print all (" + pages.length + ")"
                  : "Print label"
          }}
        </button>
        <p v-if="ready && chosen.some((p) => !p.ink)" class="note">
          Blank label in selection. Choose a label with content.
        </p>
      </section>
      <footer>
        <button @click="showLog = !showLog" :aria-expanded="showLog">
          <Icon name="terminal" /> Printer log <span>{{ history.length }}</span>
        </button>
        <button :title="message || busy" class="status" role="status" @click="showLog = true">
          {{ message || busy || "" }}
        </button>
      </footer>
    </aside>
    <SplitPane>
      <template #editor><FilePanel :workspace="workspace" /></template>
      <section class="canvas">
        <div class="bar">
          Preview <span class="meta preview-name" :title="entry">{{ entry }}</span>
          <button
            class="ml-auto"
            title="Show dimensions"
            aria-label="Show dimensions"
            :aria-pressed="guides"
            @click="guides = !guides"
          >
            <Icon name="ruler" />
          </button>
          <button v-if="pages.length <= 1" class="outline" @click="download()" :disabled="!ready">
            <Icon name="download" />PNG
          </button>
        </div>
        <div class="selection" v-if="pages.length > 1">
          <span>{{
            selected.length ? selected.length + " selected" : pages.length + " labels"
          }}</span>
          <button @click="selected = pages.map((_, i) => i)">Select all</button>
          <button @click="selected = []" :disabled="!selected.length">Clear</button>
        </div>
        <p v-if="error" class="problem" role="alert">{{ error }}</p>
        <div v-if="!pages.length" class="empty">
          {{
            error ? "Preview unavailable" : updating ? "Rendering…" : "No \u003clabl\u003e found"
          }}
        </div>
        <div v-else class="viewport" :class="{ waiting: updating || error }">
          <div class="board" :class="{ multiple: pages.length > 1 }">
            <div
              v-for="(page, i) in pages"
              :key="i"
              class="sheet"
              :class="{ picked: selected.includes(i) }"
              :style="{
                '--ratio': page.preview.width / page.preview.height,
                '--scale': zoom / 100,
              }"
            >
              <template v-if="guides"
                ><span class="across"
                  ><b>{{ page.preview.rotate ? inputHeight : inputWidth }} {{ units }}</b></span
                ><span class="down"
                  ><b>{{ page.preview.rotate ? inputWidth : inputHeight }} {{ units }}</b></span
                ></template
              >
              <label>
                <img alt="Thermal label preview" :class="{ round }" :src="page.preview.url" />
                <span v-if="pages.length > 1" class="select-label"
                  ><input v-model="selected" type="checkbox" :value="i" />{{
                    page.name || "Label " + (i + 1)
                  }}</span
                >
              </label>
              <button
                v-if="pages.length > 1"
                class="page-download"
                :disabled="!ready"
                :aria-label="'Export PNG ' + (i + 1)"
                @click="download(i)"
              >
                <Icon name="download" />
              </button>
            </div>
          </div>
        </div>
        <div v-if="pages.length" class="zoom">
          <button aria-label="Zoom out" :disabled="zoom <= 25" @click="zoom -= 25">
            <Icon name="minus" />
          </button>
          <button title="Reset zoom" @click="zoom = 100">{{ zoom }}%</button>
          <button aria-label="Zoom in" :disabled="zoom >= 400" @click="zoom += 25">
            <Icon name="plus" />
          </button>
          <button title="Fit label" aria-label="Fit label" @click="zoom = 100">
            <Icon name="fit" />
          </button>
        </div>
      </section>
    </SplitPane>
  </main>
  <section class="logs" v-if="showLog" @keydown.esc="showLog = false">
    <div class="bar">
      Printer log<button class="ml-auto" @click="showLog = false" aria-label="Close printer log">
        <Icon name="close" />
      </button>
    </div>
    <pre>{{ [message, ...history].filter(Boolean).join("\n") || "No printer activity yet." }}</pre>
  </section>
</template>
