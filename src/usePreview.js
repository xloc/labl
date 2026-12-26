import { ref, shallowRef, computed, watch } from "vue";
import { compileFiles } from "./compiler";
import { mountSandbox } from "./sandbox";
import { renderPages } from "./render";
import { dots } from "./units";
import { targets } from "./files";

export function usePreview({ files, entry, loaded }, width, height, stock) {
  const pages = shallowRef([]),
    updating = ref(true),
    error = ref(""),
    selected = ref([]);
  const ready = computed(() => !updating.value && !error.value && pages.value.length > 0);
  const chosen = computed(() => targets(pages.value, selected.value));
  watch(
    [files, entry, loaded, width, height, stock],
    ([files, entry, loaded, w, h, stock], _, cleanup) => {
      if (!loaded) return;
      updating.value = true;
      error.value = "";
      if (w < 20 || w > 50 || h < 8 || h > 350) {
        error.value = "Width must be 20–50 mm and height 8–350 mm.";
        return;
      }
      let dispose,
        cancelled = false,
        revision = 0;
      const fail = (e) => {
        if (import.meta.env.DEV) console.error("[labl] Preview failed", e.message);
        if (!cancelled) {
          revision++;
          error.value = e.message || String(e);
          updating.value = false;
        }
      };
      const timer = setTimeout(async () => {
        try {
          const compiled = await compileFiles(files, entry);
          if (cancelled) return;
          dispose = mountSandbox(
            { ...compiled, width: dots(Math.min(48, w)), height: dots(h) },
            async (snapshot) => {
              const version = ++revision;
              updating.value = true;
              try {
                const output = await renderPages(
                  snapshot,
                  compiled.styles,
                  w,
                  h,
                  stock.endsWith("Round"),
                );
                if (cancelled || version !== revision) return;
                if (output.length !== pages.value.length) selected.value = [];
                pages.value = output;
                if (import.meta.env.DEV) console.debug("[labl] Rasterized", output.length, "labels");
                error.value = "";
                updating.value = false;
              } catch (e) {
                if (version === revision) fail(e);
              }
            },
            fail,
          );
        } catch (e) {
          fail(e);
        }
      }, 190);
      cleanup(() => {
        clearTimeout(timer);
        cancelled = true;
        dispose?.();
      });
    },
    { deep: true, immediate: true },
  );
  watch(entry, () => (selected.value = []));
  return { pages, chosen, ready, updating, error, selected };
}
