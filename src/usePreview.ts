import type { Workspace } from "./workspace.ts";
import { errorMessage } from "./errors.ts";
import { ref, shallowRef, computed, watch, type Ref } from "vue";
import { compileFiles } from "./compiler.ts";
import { mountSandbox } from "./sandbox.ts";
import { renderPages, type Page } from "./render.ts";
import { dots } from "./units.ts";
import { targets } from "./files.ts";

// Vue's number inputs emit an empty string while the field is cleared.
export type Dimension = number | "";

export function usePreview(
  { files, entry, loaded }: Workspace,
  width: Ref<Dimension>,
  height: Ref<Dimension>,
  stock: Ref<string>,
) {
  const pages = shallowRef<Page[]>([]),
    updating = ref(true),
    error = ref(""),
    selected = ref<number[]>([]);
  const ready = computed(() => !updating.value && !error.value && pages.value.length > 0);
  const chosen = computed(() => targets(pages.value, selected.value));
  watch(
    [files, entry, loaded, width, height, stock],
    ([files, entry, loaded, w, h, stock], _, cleanup) => {
      if (!loaded) return;
      updating.value = true;
      error.value = "";
      if (w === "" || h === "" || w < 20 || w > 50 || h < 8 || h > 350) {
        error.value = "Width must be 20–50 mm and height 8–350 mm.";
        return;
      }
      let dispose: (() => void) | undefined,
        cancelled = false,
        revision = 0;
      const fail = (e: unknown) => {
        const message = errorMessage(e);
        if (import.meta.env.DEV) console.error("[labl] Preview failed", message);
        if (!cancelled) {
          revision++;
          error.value = message;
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
                if (import.meta.env.DEV)
                  console.debug("[labl] Rasterized", output.length, "labels");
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
