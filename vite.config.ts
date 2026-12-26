import { defineConfig } from "vite-plus";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { build } from "rolldown";

// The iframe runs the bootstrap as a classic script and imports the runtime as ESM.
const sandboxEntries = new Map([
  ["virtual:label-bootstrap", "src/bootstrap.ts"],
  ["virtual:label-runtime", "src/runtime.ts"],
]);

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    {
      name: "label-runtime",
      resolveId(id) {
        return sandboxEntries.has(id) ? "\0" + id : undefined;
      },
      async load(id) {
        if (!id.startsWith("\0")) return;
        const input = sandboxEntries.get(id.slice(1));
        if (!input) return;
        const { output } = await build({
          input,
          platform: "browser",
          write: false,
          output: { format: input === "src/bootstrap.ts" ? "iife" : "es", minify: true },
        });
        for (const file of Object.keys(output[0].modules))
          if (file.startsWith(process.cwd() + "/src/")) this.addWatchFile(file);
        return "export default " + JSON.stringify(output[0].code);
      },
    },
  ],
  server: {
    port: 5174,
    strictPort: true,
    forwardConsole: { logLevels: ["debug", "error"] },
  },
  base: "./",
});
