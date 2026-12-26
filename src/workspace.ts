import { computed, ref, shallowRef, watch } from "vue";
import { wrapLabel, validateName, type Files } from "./files.ts";
import { sample } from "./paper.ts";

export type Workspace = ReturnType<typeof useWorkspace>;

interface StoredWorkspace {
  files: Files;
  entry: string;
  active: string;
}

const dbName = "labelpress-files";
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(dbName, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("workspace");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
function read(db: IDBDatabase): Promise<StoredWorkspace | undefined> {
  return new Promise((resolve, reject) => {
    const request = db.transaction("workspace").objectStore("workspace").get("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export function useWorkspace({ html }: { html?: string }) {
  const files = ref<Files>({ "Labels.vue": wrapLabel(html ?? sample) });
  const active = ref("Labels.vue");
  const entry = ref(active.value);
  const stored = ref(true),
    loaded = ref(false);
  const cache = shallowRef<IDBDatabase | null>(null);
  const text = computed({
    get: () => files.value[active.value],
    set: (v) => (files.value[active.value] = v),
  });
  function open(name: string) {
    active.value = name;
    if (name.endsWith(".vue")) entry.value = name;
  }
  function add(name: string, source: string) {
    validateName(name, files.value);
    files.value[name] = source;
    open(name);
  }
  function remove() {
    const rest = Object.keys(files.value).filter((f) => f !== active.value);
    const vue = rest.find((f) => f.endsWith(".vue"));
    if (!vue) throw Error("Keep at least one Vue file.");
    delete files.value[active.value];
    if (!Object.hasOwn(files.value, entry.value)) entry.value = vue;
    open(entry.value);
  }
  function rename(name: string) {
    const old = active.value;
    validateName(name, files.value, old);
    if (old.split(".").pop() !== name.split(".").pop())
      throw Error("Keep the same file extension.");
    files.value = Object.fromEntries(
      Object.entries(files.value).map(([f, src]) => [f === old ? name : f, src]),
    );
    open(name);
  }
  database()
    .then(async (db) => {
      cache.value = db;
      const record = await read(db);
      if (record) {
        files.value = record.files;
        entry.value = record.entry;
        active.value = record.active;
      }
    })
    .catch(() => (stored.value = false))
    .finally(() => (loaded.value = true));
  watch(
    [files, entry, active, loaded],
    () => {
      if (!loaded.value || !cache.value) return;
      try {
        const tx = cache.value.transaction("workspace", "readwrite");
        tx.objectStore("workspace").put(
          {
            files: { ...files.value },
            active: active.value,
            entry: entry.value,
          } satisfies StoredWorkspace,
          "files",
        );
        tx.oncomplete = () => (stored.value = true);
        tx.onabort = () => (stored.value = false);
      } catch {
        stored.value = false;
      }
    },
    { deep: true },
  );
  return { files, active, entry, stored, loaded, text, open, add, remove, rename };
}
