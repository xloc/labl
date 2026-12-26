import { snippet } from "@codemirror/autocomplete";
import { componentName, builtins } from "./files.js";
import { babelParse, parse } from "@vue/compiler-sfc";

const attributes = {
  Labl: ["name", "rotate"],
  QRCode: ["value", "size"],
  Barcode: ["value", "width", "height"],
  Image: ["src", "width", "height", "alt"],
};
const templates = {
  labl: 'labl class="#{class}">\n\t#{content}\n</labl>',
  QRCode: 'QRCode value="#{value}" size="#{12mm}" />',
  Barcode: 'Barcode value="#{value}" width="#{30mm}" height="#{8mm}" />',
  Image: 'Image :src="#{logo}" width="#{12mm}" />',
  template: "template>\n\t#{content}\n</template>",
  script: "script setup>\n\t#{code}\n</script>",
  style: "style scoped>\n\t#{css}\n</style>",
};
const vue = [
  "ref",
  "computed",
  "reactive",
  "watch",
  "watchEffect",
  "onMounted",
  "defineProps",
  "defineEmits",
  "defineModel",
  "withDefaults",
  "nextTick",
  "toRefs",
];
const tags = [
  "template",
  "script",
  "style",
  "div",
  "span",
  "p",
  "section",
  "h1",
  "header",
  "footer",
  "strong",
  "b",
  "slot",
  "component",
];
const directives = [
  "class",
  "style",
  "v-for",
  "v-if",
  "v-else",
  "v-else-if",
  "v-show",
  "v-bind",
  "v-model",
  "v-on",
  "key",
  "ref",
];
const physical = [
  "p-[2mm]",
  "gap-[1mm]",
  "w-[1cm]",
  "h-[8mm]",
  "text-[9pt]",
  "text-[16px]",
  "text-[32px]",
  "border-[2px]",
  "rounded-[1mm]",
];
const keyName = (prop) => prop.key?.name || prop.key?.value;
export function propsOf(source) {
  const names = new Set();
  try {
    const descriptor = parse(source).descriptor;
    for (const script of [descriptor.scriptSetup, descriptor.script]) {
      if (!script) continue;
      const ast = babelParse(script.content, { sourceType: "module", plugins: ["typescript"] });
      function read(node) {
        for (const field of node?.properties || node?.members || []) names.add(keyName(field));
        for (const field of node?.elements || []) names.add(field?.value);
      }
      function inspect(n) {
        if (!n) return;
        if (n.callee?.name === "withDefaults") inspect(n.arguments[0]);
        if (n.callee?.name === "defineProps") {
          read(n.arguments[0]);
          read(n.typeParameters?.params[0]);
        }
      }
      for (const node of ast.program.body) {
        inspect(node.expression);
        for (const decl of node.declarations || []) inspect(decl.init);
        if (node.type === "ExportDefaultDeclaration")
          read(node.declaration.properties?.find((p) => keyName(p) === "props")?.value);
      }
    }
  } catch {}
  return [...names].filter(Boolean);
}
const options = (list, type) => [...new Set(list)].map((label) => ({ label, type }));
export function suggestions(files, file, tailwind) {
  const classes = options([...physical, ...tailwind], "class");
  return (context) => {
    const { state, pos } = context;
    const before = state.sliceDoc(Math.max(0, pos - 3000), pos);
    const token = context.matchBefore(/[\w$-]*/);
    const from = token?.from ?? pos;
    const match = before.match(/(?:^|\s)class\s*=\s*(["'])([^"']*)$/);
    if (match) {
      const prefix = match[2].split(/\s+/).pop().split(":").pop();
      const start = pos - prefix.length;
      return { from: start, options: classes, validFor: /^[\w./[\]%-]*$/ };
    }
    if (/(?:from\s*|import\s*)['"]\.\/[^'"]*$/.test(before)) {
      return {
        from: pos - before.split("./").pop().length,
        options: options(
          Object.keys(files).filter((f) => f !== file),
          "text",
        ),
      };
    }
    const local = Object.keys(files).filter((f) => f.endsWith(".vue") && f !== file);
    if (/<[\w-]*$/.test(before)) {
      const labels = [...builtins, ...local.map(componentName), ...tags];
      return {
        from,
        options: labels.map((label) => ({
          label,
          type: "type",
          detail: builtins.includes(label)
            ? "labl"
            : local.some((f) => componentName(f) === label)
              ? "Local component"
              : "Vue / HTML",
          apply: snippet(
            templates[label] ??
              (/^[A-Z]/.test(label) ? label + " #{}/>" : label + ">#{}</" + label + ">"),
          ),
        })),
      };
    }
    const tag = before.match(/<([\w-]+)\s[^<>]*$/);
    if (
      tag &&
      !/["'][^"']*$/.test(before.slice(before.lastIndexOf("=") + 1).replace(/(["']).*?\1/g, ""))
    ) {
      const name = tag[1] === "Label" ? "Labl" : componentName(tag[1]);
      const source = local.find((f) => componentName(f) === name);
      const props = attributes[name] ?? (source ? propsOf(files[source]) : []);
      return {
        from,
        options: [...new Set([...props, ...directives])].map((label) => ({
          label,
          type: "property",
          boost: props.includes(label) ? 10 : 0,
          apply: snippet(label + '="#{}"'),
        })),
      };
    }
    if (!context.explicit && !token?.text) return null;
    const code = state.doc.toString();
    const names = [...code.matchAll(/(?:const|let|function|class)\s+([\w$]+)/g)].map((m) => m[1]);
    for (const group of code.matchAll(/import\s+([^'"]+?)\s+from/g))
      names.push(...(group[1].match(/[\w$]+/g) || []));
    return {
      from,
      options: [...options([...names, ...propsOf(code)], "variable"), ...options(vue, "function")],
    };
  };
}
