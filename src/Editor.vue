<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from "vue";
import { basicSetup } from "codemirror";
import { EditorView, keymap } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { indentWithTab } from "@codemirror/commands";
import type { CompletionContext } from "@codemirror/autocomplete";
import { StreamLanguage, type StreamParser } from "@codemirror/language";
import { html as markup } from "@codemirror/legacy-modes/mode/xml";
import { javascript, typescript, json } from "@codemirror/legacy-modes/mode/javascript";
import { css } from "@codemirror/legacy-modes/mode/css";
import { suggestions } from "./suggest.ts";
import { tailwindClasses } from "./tailwindClasses.ts";
import Icon from "./Icon.vue";
import type { Files } from "./files.ts";

const text = defineModel<string>({ required: true });
const props = defineProps<{ file: string; files: Files; stored: boolean }>();
const host = ref<HTMLDivElement>(),
  cursor = ref("1 : 1");
let view: EditorView | undefined;
const parsers = { markup, javascript, typescript, css };
interface SfcState {
  mode: keyof typeof parsers;
  inner: unknown;
}

const sfc: StreamParser<SfcState> = {
  startState: () => ({ mode: "markup", inner: markup.startState?.(2) }),
  copyState(s) {
    return {
      mode: s.mode,
      inner: parsers[s.mode].copyState?.(s.inner) ?? Object.assign({}, s.inner),
    };
  },
  indent(state, after, ctx) {
    return parsers[state.mode].indent?.(state.inner, after, ctx) ?? null;
  },
  token(stream, state) {
    let mode = state.mode;
    if (stream.sol() && /^\s*<\/(script|style)>/.test(stream.string)) mode = "markup";
    if (mode !== state.mode) {
      state.mode = mode;
      state.inner = parsers[mode].startState?.(2);
    }
    const token = parsers[mode].token(stream, state.inner);
    if (stream.eol() && /^\s*<(script|style)\b[^>]*>\s*$/.test(stream.string)) {
      state.mode = stream.string.includes("<style")
        ? "css"
        : /lang=["']ts/.test(stream.string)
          ? "typescript"
          : "javascript";
      state.inner = parsers[state.mode].startState?.(2);
    }
    return token;
  },
};
let complete = suggestions(props.files, props.file, []);
tailwindClasses.then((classes) => {
  complete = suggestions(props.files, props.file, classes);
});
onMounted(() => {
  if (!host.value) return;
  const extension = props.file.slice(props.file.lastIndexOf(".") + 1);
  const scripts: Record<string, StreamParser<unknown>> = { js: javascript, ts: typescript, json };
  const language =
    extension === "vue" ? StreamLanguage.define(sfc) : StreamLanguage.define(scripts[extension]);
  view = new EditorView({
    parent: host.value,
    state: EditorState.create({
      doc: text.value,
      extensions: [
        basicSetup,
        language,
        language.data.of({ autocomplete: (context: CompletionContext) => complete(context) }),
        keymap.of([indentWithTab]),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "Edit " + props.file }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) text.value = u.state.doc.toString();
          const pos = u.state.selection.main.head,
            line = u.state.doc.lineAt(pos);
          cursor.value = line.number + " : " + (pos - line.from + 1);
        }),
      ],
    }),
  });
});
onBeforeUnmount(() => view?.destroy());
</script>
<template>
  <div v-if="/\.(png|jpe?g|webp|gif)$/.test(file)" class="asset">
    <img :src="text" alt="Imported asset" />
  </div>
  <div v-else ref="host" class="source"></div>
  <footer>
    <span>1 px = 1 dot · 1 rem = 16 dots</span
    ><span :title="stored ? 'Saved locally' : 'Storage unavailable'"
      ><Icon v-if="stored" name="check" /> <b v-else>Unsaved</b> Ln {{ cursor }}</span
    >
  </footer>
</template>
<style scoped>
.source,
.asset {
  min-height: 0;
  flex: 1;
  overflow: hidden;
}
.asset {
  display: grid;
  place-items: center;
}
.asset img {
  max-height: 100%;
  max-width: 100%;
  object-fit: contain;
}
.source :deep(.cm-editor) {
  height: 100%;
  outline: none;
}
.source :deep(.cm-scroller) {
  font:
    13px/1.75 "SFMono-Regular",
    Consolas,
    monospace;
}
.source :deep(.cm-content) {
  padding: 16px 0;
}
.source :deep(.cm-line) {
  padding-inline: 10px;
}
.source :deep(.cm-gutters) {
  background: white;
  border: none;
  color: #8d97a5;
}
.source :deep(.cm-activeLine),
.source :deep(.cm-activeLineGutter) {
  background: #f4f4fb;
}
footer {
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0 6px;
  padding: 0 12px;
}
footer span {
  display: flex;
  gap: 4px;
  align-items: center;
  font-variant-numeric: tabular-nums;
}
</style>
