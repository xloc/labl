import { snippet, type CompletionContext, type CompletionResult } from "@codemirror/autocomplete";
import type { Node } from "@babel/types";
import { componentName, builtins, type Files } from "./files.ts";
import { babelParse, parse } from "@vue/compiler-sfc";

const attributes: Record<string, string[]> = {
  Labl: ["name", "rotate"],
  QRCode: ["value", "size"],
  Barcode: ["value", "width", "height"],
  Image: ["src", "width", "height", "alt"],
};
const templates: Record<string, string> = {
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
function keyName(prop: Node) {
  if (!("key" in prop)) return;
  if (prop.key.type === "Identifier") return prop.key.name;
  return prop.key.type === "StringLiteral" ? prop.key.value : undefined;
}

export function propsOf(source: string) {
  const names = new Set<string>();
  try {
    const descriptor = parse(source).descriptor;
    for (const script of [descriptor.scriptSetup, descriptor.script]) {
      if (!script) continue;
      const ast = babelParse(script.content, { sourceType: "module", plugins: ["typescript"] });
      function read(node?: Node) {
        if (node?.type === "ArrayExpression") {
          for (const field of node.elements)
            if (field?.type === "StringLiteral") names.add(field.value);
        } else if (node?.type === "ObjectExpression" || node?.type === "TSTypeLiteral") {
          for (const field of node.type === "ObjectExpression" ? node.properties : node.members) {
            const name = keyName(field);
            if (name) names.add(name);
          }
        }
      }
      function inspect(node?: Node | null) {
        if (node?.type !== "CallExpression" || node.callee.type !== "Identifier") return;
        if (node.callee.name === "withDefaults") inspect(node.arguments[0]);
        if (node.callee.name === "defineProps") {
          read(node.arguments[0]);
          read(node.typeParameters?.params[0]);
        }
      }
      for (const node of ast.program.body) {
        if (node.type === "ExpressionStatement") inspect(node.expression);
        if (node.type === "VariableDeclaration")
          for (const decl of node.declarations) inspect(decl.init);
        if (
          node.type === "ExportDefaultDeclaration" &&
          node.declaration.type === "ObjectExpression"
        ) {
          const props = node.declaration.properties.find((p) => keyName(p) === "props");
          if (props?.type === "ObjectProperty") read(props.value);
        }
      }
    }
  } catch {}
  return [...names];
}
const options = (list: string[], type: string) =>
  [...new Set(list)].map((label) => ({ label, type }));
export function suggestions(files: Files, file: string, tailwind: string[]) {
  const classes = options([...physical, ...tailwind], "class");
  return (context: CompletionContext): CompletionResult | null => {
    const { state, pos } = context;
    const before = state.sliceDoc(Math.max(0, pos - 3000), pos);
    const token = context.matchBefore(/[\w$-]*/);
    const from = token?.from ?? pos;
    const match = before.match(/(?:^|\s)class\s*=\s*(["'])([^"']*)$/);
    if (match) {
      const prefix = match[2].split(/[\s:]/).at(-1) ?? "";
      const start = pos - prefix.length;
      return { from: start, options: classes, validFor: /^[\w./[\]%-]*$/ };
    }
    const path = before.match(/(?:from\s*|import\s*)['"]\.\/([^'"]*)$/);
    if (path) {
      return {
        from: pos - path[1].length,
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
