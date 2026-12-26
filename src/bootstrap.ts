import { errorMessage } from "./errors.ts";
import type { SandboxInput } from "./sandbox.ts";

function moduleUrl(code: string) {
  return URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
}

window.addEventListener(
  "message",
  async ({ data }: MessageEvent<SandboxInput & { runtime: string }>) => {
    try {
      const { runtime, modules, ...options } = data;
      const imports: Record<string, string> = { vue: moduleUrl(runtime) };
      for (const [name, code] of Object.entries(modules)) {
        const specifier = name.startsWith("template/") ? name : "file/" + name;
        imports[specifier] = moduleUrl(code);
      }
      const map = document.createElement("script");
      map.type = "importmap";
      map.textContent = JSON.stringify({ imports });
      document.head.append(map);
      const vue: typeof import("./runtime.ts") = await import(imports.vue);
      await vue.start(options);
    } catch (e) {
      parent.postMessage({ error: errorMessage(e) }, "*");
    }
  },
  { once: true },
);
