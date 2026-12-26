import { parse, compileScript, compileTemplate, compileStyle, babelParse } from "@vue/compiler-sfc";
import { errorMessage } from "./errors.ts";
import { componentName, type Files } from "./files.ts";

async function transpile(code: string) {
  const { default: ts } = await import("typescript");
  const { outputText, diagnostics } = ts.transpileModule(code, {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  if (diagnostics?.length)
    throw Error(ts.flattenDiagnosticMessageText(diagnostics[0].messageText, "\n"));
  return outputText;
}

function check(errors: (string | Error)[]) {
  if (errors.length) throw Error(errors.map(errorMessage).join("\n"));
}

// Imports from a blob module need bare specifiers in the iframe import map.
function link(code: string, files: Files, deps: Set<string>) {
  const ast = babelParse(code, { sourceType: "module" });
  for (const node of ast.program.body.slice().reverse()) {
    if (!("source" in node)) continue;
    const source = node.source;
    if (!source || source.value === "vue" || source.value.startsWith("template/")) continue;
    const name = source.value.replace(/^\.\//, "");
    if (!source.value.startsWith("./") || !Object.hasOwn(files, name))
      throw Error("Cannot import " + source.value + ". Use a file in this workspace or vue.");
    if (source.start == null || source.end == null) throw Error("Missing import location.");
    deps.add(name);
    code = code.slice(0, source.start) + JSON.stringify("file/" + name) + code.slice(source.end);
  }
  return code;
}

export async function compileFiles(files: Files, entry: string) {
  const modules: Record<string, string> = {};
  const styles: string[] = [];
  const registry: Record<string, string> = {};
  const components = new Map(
    Object.keys(files)
      .filter((f) => f.endsWith(".vue"))
      .map((f) => [componentName(f), f]),
  );
  const todo = new Set([entry]);
  for (const name of todo) {
    try {
      let code = files[name];
      if (/\.(png|jpe?g|gif|webp)$/.test(name)) {
        modules[name] = "export default " + JSON.stringify(code);
        continue;
      }
      if (name.endsWith(".json")) {
        modules[name] =
          "export default JSON.parse(" + JSON.stringify(JSON.stringify(JSON.parse(code))) + ")";
        continue;
      }
      if (name.endsWith(".vue")) {
        const { descriptor: d, errors } = parse(code, { filename: name });
        check(errors);
        const id =
          "data-v-" +
          Array.from(name)
            .map((c) => c.charCodeAt(0).toString(16))
            .join("");
        const scoped = d.styles.some((s) => s.scoped);
        const script =
          d.script || d.scriptSetup ? compileScript(d, { id, genDefaultAs: "__component" }) : null;
        code = script?.content || "const __component={}";
        if (script?.lang === "ts") code = await transpile(code);
        if (d.template) {
          const t = compileTemplate({
            id,
            filename: name,
            scoped,
            source: d.template.content,
            compilerOptions: {
              bindingMetadata: script?.bindings,
              expressionPlugins: script?.lang === "ts" ? ["typescript"] : [],
            },
          });
          check(t.errors);
          for (const tag of t.ast?.components ?? []) {
            const key = componentName(tag);
            const file = components.get(key);
            if (file) {
              registry[key] = file;
              todo.add(file);
            }
          }
          const templateName = "template/" + name;
          modules[templateName] = script?.lang === "ts" ? await transpile(t.code) : t.code;
          code +=
            '\nimport {render as __render} from "' +
            templateName +
            '"\n__component.render=__render;';
        }
        for (const block of d.styles) {
          if (block.lang && block.lang !== "css") throw Error("Use plain CSS in <style>.");
          const style = compileStyle({
            id,
            filename: name,
            scoped: block.scoped,
            source: block.content,
          });
          check(style.errors);
          styles.push(style.code);
        }
        if (scoped) code += "\n__component.__scopeId=" + JSON.stringify(id) + ";";
        code += "\nexport default __component";
      } else if (name.endsWith(".ts")) code = await transpile(code);
      modules[name] = link(code, files, todo);
    } catch (e) {
      throw Error(name + " · " + errorMessage(e));
    }
  }
  return { modules, registry, styles, entry };
}
