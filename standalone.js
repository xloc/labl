import { readFileSync, writeFileSync } from "node:fs";
const asset = (path) => readFileSync("dist/" + path, "utf8");
const page = asset("index.html")
  .replace(
    /(<link rel="icon"[^>]*href=")([^"]+\.svg)"/,
    (_, prefix, path) => prefix + "data:image/svg+xml;base64," + Buffer.from(asset(path)).toString("base64") + '"',
  )
  .replace(
    /<script [^>]*src="([^"]+)"[^>]*><\/script>/,
    (_, path) =>
      '<script type="module">' + asset(path).replaceAll("</script", "<\\/script") + "</script>",
  )
  .replace(
    /<link [^>]*href="([^"]+\.css)"[^>]*>/,
    (_, path) => "<style>" + asset(path) + "</style>",
  );
if (!page.includes('<script type="module">') || !page.includes("<style>"))
  throw Error("Missing inline assets");
writeFileSync("labl.html", page);
