<script setup lang="ts">
import { ref, nextTick, watch } from "vue";
import Icon from "./Icon.vue";
import Editor from "./Editor.vue";
import { wrapLabel } from "./files.ts";
import type { Workspace } from "./workspace.ts";
import { errorMessage } from "./errors.ts";

type Action = "New file" | "Rename" | "Delete" | "Files";

const props = defineProps<{ workspace: Workspace }>();
const { files, active, stored, loaded, open, add, remove, rename, text } = props.workspace;
const dialog = ref<HTMLDialogElement>(),
  mode = ref<Action>(),
  filename = ref(""),
  field = ref<HTMLInputElement>(),
  problem = ref(""),
  tabs = ref<HTMLElement>(),
  picker = ref<HTMLInputElement>();
const image = (f: string) => /\.(png|jpe?g|gif|webp)$/.test(f);
watch(active, async () => {
  await nextTick();
  tabs.value
    ?.querySelector("[aria-pressed=true]")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
});
async function show(action: Action) {
  mode.value = action;
  problem.value = "";
  filename.value = action === "Rename" ? active.value : "";
  dialog.value?.showModal();
  await nextTick();
  field.value?.focus();
}
function submit() {
  const name = filename.value.trim();
  try {
    if (mode.value === "Rename") rename(name);
    else if (mode.value === "Delete") remove();
    else {
      if (image(name)) throw Error("Use Import to add an image.");
      add(
        name,
        name.endsWith(".vue")
          ? wrapLabel('<div class="grid h-full place-items-center text-[9pt]">New label</div>')
          : name.endsWith(".json")
            ? "[]\n"
            : "",
      );
    }
    dialog.value?.close();
  } catch (e) {
    problem.value = errorMessage(e);
  }
}
async function load(event: Event) {
  const input = event.currentTarget;
  if (!(input instanceof HTMLInputElement) || !input.files) return;
  const batch = Array.from(input.files);
  input.value = "";
  const failures = [];
  for (const file of batch) {
    try {
      const content = image(file.name)
        ? await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === "string") resolve(reader.result);
              else reject(Error("Could not read image."));
            };
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
          })
        : await file.text();
      add(file.name, content);
    } catch (e) {
      failures.push(file.name + ": " + errorMessage(e));
    }
  }
  if (failures.length) {
    await show("Files");
    problem.value = failures.join("\n");
  }
}
function download() {
  const a = document.createElement("a");
  a.download = active.value;
  const blob = !image(active.value);
  a.href = blob ? URL.createObjectURL(new Blob([text.value], { type: "text/plain" })) : text.value;
  a.click();
  if (blob) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
</script>
<template>
  <section class="editor">
    <div class="bar">
      <nav ref="tabs" aria-label="Files">
        <button
          v-for="(_, name) in files"
          :key="name"
          :aria-pressed="name === active"
          @click="open(name)"
        >
          {{ name }}
        </button>
      </nav>
      <button aria-label="New file" title="New file" @click="show('New file')">
        <Icon name="plus" />
      </button>
      <button aria-label="Manage files" title="Manage files" @click="show('Files')">•••</button>
    </div>
    <Editor
      v-if="loaded"
      :key="active"
      :file="active"
      :files="files"
      :stored="stored"
      v-model="text"
    />
    <input
      hidden
      ref="picker"
      multiple
      type="file"
      accept=".vue,.js,.ts,.json,.png,.jpg,.jpeg,.gif,.webp"
      @change="load"
    />
    <dialog ref="dialog" @click.self="dialog?.close()">
      <div class="p-5">
        <div class="flex items-center justify-between mb-4">
          <h2>{{ mode }}</h2>
          <button aria-label="Close" @click="dialog?.close()"><Icon name="close" /></button>
        </div>
        <template v-if="mode === 'Files'">
          <div class="list">
            <button
              v-for="(_, name) in files"
              :key="name"
              :aria-pressed="name === active"
              @click="open(name)"
            >
              {{ name }}
            </button>
          </div>
          <div class="actions">
            <button @click="picker?.click()">Import…</button>
            <button @click="download">Export</button>
            <button @click="show('Rename')">Rename</button>
            <button @click="show('Delete')">Delete</button>
          </div>
          <p>
            Open a Vue file to preview its &lt;labl&gt; instances. Local components register by
            filename.
          </p>
        </template>
        <form v-else @submit.prevent="submit">
          <p v-if="mode === 'Delete'">Delete {{ active }} from this browser?</p>
          <template v-else
            ><input
              ref="field"
              v-model="filename"
              placeholder="Coffee.vue"
              aria-label="Filename"
              required
            />
            <p>
              {{
                mode === "Rename"
                  ? "Update any references to the old name in your code."
                  : "Vue, JavaScript, TypeScript or JSON"
              }}
            </p></template
          >
          <button class="primary">{{ mode === "New file" ? "Create" : mode }}</button>
        </form>
        <p role="alert" v-if="problem">{{ problem }}</p>
      </div>
    </dialog>
  </section>
</template>
<style scoped>
.editor {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.bar {
  gap: 3px;
  padding: 0 10px 0 0;
}
nav {
  display: flex;
  min-width: 0;
  flex: 1;
  overflow-x: auto;
  overflow-y: hidden;
  height: 100%;
  scrollbar-width: none;
}
.bar nav button {
  flex: none;
  height: 100%;
  padding: 0 16px;
}
nav button,
.list button {
  color: var(--muted);
  padding: 0 12px;
  border-radius: 0;
}
button[aria-pressed="true"] {
  background: var(--tint);
  color: var(--accent);
  box-shadow: inset 0 -2px var(--accent);
}
dialog {
  margin: auto;
  width: min(420px, 95vw);
  border-radius: 14px;
  color: inherit;
}
dialog::backdrop {
  background: #16212355;
}
.list {
  max-height: 40vh;
  overflow: auto;
  border: 1px solid var(--line);
}
.list button {
  width: 100%;
  justify-content: start;
  height: 36px;
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin: 14px 0;
}
.actions button {
  border: 1px solid var(--line);
  padding: 7px 10px;
}
p {
  margin-top: 10px;
  font-size: 13px;
  color: var(--muted);
}
</style>
