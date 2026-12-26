// This module runs only inside an opaque-origin sandbox.
import { createApp, defineComponent, h, nextTick } from "vue/dist/vue.esm-browser.prod.js";
export * from "vue/dist/vue.esm-browser.prod.js";
import type { Component } from "vue";
import type { RuntimeOptions, SandboxResult } from "./sandbox.ts";
import { barcode, length, qr, type Graphic } from "./codes.ts";
import { errorMessage } from "./errors.ts";
import { layout } from "./printLayout.ts";
import { printLength } from "./units.ts";

const notify = (payload: SandboxResult) => parent.postMessage(payload, "*");
function graphic({ width, height, path }: Graphic) {
  return h(
    "svg",
    {
      width,
      height,
      viewBox: "0 0 " + width + " " + height,
      "shape-rendering": "crispEdges",
      style: { flexShrink: 0 },
    },
    [h("rect", { width, height, fill: "white" }), h("path", { d: path, fill: "black" })],
  );
}
const QRCode = defineComponent({
  props: {
    value: { type: [String, Number], required: true },
    size: { type: [String, Number], default: "12mm" },
  },
  setup: (p) => () => graphic(qr(p.value, p.size)),
});
const Barcode = defineComponent({
  props: {
    value: { type: [String, Number], required: true },
    width: { type: [String, Number], default: "30mm" },
    height: { type: [String, Number], default: "8mm" },
  },
  setup: (p) => () => graphic(barcode(p.value, p.width, p.height)),
});
const Picture = defineComponent({
  props: {
    src: { type: String, required: true },
    width: [String, Number],
    height: [String, Number],
  },
  setup: (p) => () => {
    if (!/^data:image\/(png|webp|jpeg|gif);base64,/i.test(p.src))
      throw Error("Image needs an imported PNG, JPEG, GIF or WebP file.");
    return h("img", {
      src: p.src,
      width: p.width && length(p.width),
      height: p.height && length(p.height),
    });
  },
});
export async function start({ entry, registry, width, height }: RuntimeOptions) {
  let failed = false;
  const fail = (e: unknown) => {
    failed = true;
    notify({ error: errorMessage(e) });
  };
  window.addEventListener("error", (e) => fail(e.message));
  window.addEventListener("unhandledrejection", (e) => fail(e.reason));
  try {
    const load = async (name: string): Promise<Component> =>
      (await import(/* @vite-ignore */ "file/" + name)).default;
    const app = createApp(await load(entry));
    app.config.errorHandler = fail;
    const labl = defineComponent({
      props: { name: String, rotate: [String, Number] },
      setup:
        (props, { slots }) =>
        () => {
          const box = layout(width, height, props.rotate);
          return h(
            "div",
            {
              "data-print-label": props.name || "",
              "data-rotate": box.rotate,
              style: { width: box.width + "px", height: box.height + "px", overflow: "hidden" },
            },
            slots.default?.(),
          );
        },
    });
    for (const [tag, component] of Object.entries({
      labl,
      Label: labl,
      QRCode,
      Barcode,
      Image: Picture,
    }))
      app.component(tag, component);
    for (const [tag, file] of Object.entries(registry)) app.component(tag, await load(file));
    const root = document.getElementById("stage");
    if (!root) throw Error("Missing preview container.");
    let timer: number;
    const capture = () => {
      if (failed) return;
      try {
        const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-print-label]"));
        if (root.querySelector("[data-print-label] [data-print-label]"))
          throw Error("Labels cannot be nested.");
        const classes = new Set<string>();
        const serializer = new XMLSerializer();
        const labels = nodes.map((node) => {
          const copy = node.cloneNode(true) as HTMLElement;
          for (const el of [copy, ...copy.querySelectorAll<HTMLElement | SVGElement>("*")]) {
            for (const name of el.classList) classes.add(name);
            if (el.hasAttribute("style"))
              for (const prop of Array.from(el.style)) {
                const val = el.style.getPropertyValue(prop);
                el.style.setProperty(prop, printLength(val), el.style.getPropertyPriority(prop));
              }
          }
          return {
            xml: serializer.serializeToString(copy),
            name: node.dataset.printLabel ?? "",
            rotate: Number(node.dataset.rotate),
          };
        });
        notify({ labels, classes: [...classes] });
      } catch (e) {
        fail(e);
      }
    };
    app.mount(root);
    await nextTick();
    capture();
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(capture, 40);
    }).observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
  } catch (e) {
    fail(e);
  }
}
