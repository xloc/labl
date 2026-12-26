import { defineConfig } from "vite-plus";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { rolldown } from "rolldown";

// Bundle a self-contained runtime for the sandbox, with no network imports.
export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    {
      name: "label-runtime",
      resolveId(id) {
        if (id === "virtual:label-runtime") return "\0" + id;
      },
      async load(id) {
        if (id !== "\0virtual:label-runtime") return;
        const bundle = await rolldown({ input: "src/runtime.js", platform: "browser" });
        try {
          const { output } = await bundle.generate({ format: "es", minify: true });
          for (const file of Object.keys(output[0].modules))
            if (file.startsWith(process.cwd() + "/src/")) this.addWatchFile(file);
          return "export default " + JSON.stringify(output[0].code);
        } finally {
          await bundle.close();
        }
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
