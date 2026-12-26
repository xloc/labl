import { readFileSync, writeFileSync } from "node:fs";
import { build } from "rolldown";

const asset = (path: string) => readFileSync("dist/" + path, "utf8");
const html = asset("index.html");
const script = /<script [^>]*src="([^"]+)"[^>]*><\/script>/;
const entry = html.match(script)?.[1];
if (!entry) throw Error("Missing app entry");

// Include the lazy TypeScript compiler so TS labels also work offline.
const { output } = await build({
  input: "dist/" + entry,
  platform: "browser",
  write: false,
  output: { format: "es", codeSplitting: false, minify: true },
});
const code = output[0].code.replaceAll("</script", "<\\/script");
const page = html
  .replace(
    /(<link rel="icon"[^>]*href=")([^"]+\.svg)"/,
    (_, prefix: string, path: string) =>
      prefix + "data:image/svg+xml;base64," + Buffer.from(asset(path)).toString("base64") + '"',
  )
  .replace(script, () => '<script type="module">' + code + "</script>")
  .replace(
    /<link [^>]*href="([^"]+\.css)"[^>]*>/,
    (_, path: string) => "<style>" + asset(path) + "</style>",
  );
if (!page.includes('<script type="module">') || !page.includes("<style>"))
  throw Error("Missing inline assets");
writeFileSync("labl.html", page);
