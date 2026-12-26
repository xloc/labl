export type Files = Record<string, string>;

export const builtins = ["labl", "QRCode", "Barcode", "Image"];
export const componentName = (file: string) =>
  file.replace(/\.vue$/, "").replace(/(?:^|-)([a-z])/g, (_, c: string) => c.toUpperCase());
export function validateName(name: string, files: Files, previous?: string) {
  if (!/^[A-Za-z][\w-]*\.(vue|json|js|ts|png|jpe?g|webp|gif)$/.test(name))
    throw Error("Use a name such as Coffee.vue, items.json or helpers.js.");
  if (
    name.endsWith(".vue") &&
    (componentName(name) === "Label" ||
      builtins.some((tag) => componentName(tag) === componentName(name)))
  )
    throw Error("That component name is built in.");
  for (const file of Object.keys(files)) {
    if (file === previous) continue;
    if (
      file.toLowerCase() === name.toLowerCase() ||
      (file.endsWith(".vue") &&
        name.endsWith(".vue") &&
        componentName(file) === componentName(name))
    )
      throw Error("A file or component with that name already exists.");
  }
}
export function wrapLabel(html: string) {
  return (
    "<template>\n  <labl>\n" +
    html
      .split("\n")
      .map((line) => "    " + line)
      .join("\n") +
    "\n  </labl>\n</template>\n"
  );
}
export function targets<T>(pages: T[], selected: number[]) {
  return pages.filter((_, i) => !selected.length || selected.includes(i));
}
