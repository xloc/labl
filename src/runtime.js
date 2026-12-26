// This module runs only inside an opaque-origin sandbox.
import { createApp, defineComponent, h, nextTick } from "vue/dist/vue.esm-browser.prod.js";
export * from "vue/dist/vue.esm-browser.prod.js";
import { barcode, qr } from "./codes.js";
import { length } from "./codes.js";
import { layout } from "./printLayout.js";
import { printLength } from "./units.js";

const notify = (payload) => parent.postMessage(payload, "*");
function graphic({ width, height, path }) {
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
  props: { value: { required: true }, size: { default: "12mm" } },
  setup: (p) => () => graphic(qr(p.value, p.size)),
});
const Barcode = defineComponent({
  props: { value: { required: true }, width: { default: "30mm" }, height: { default: "8mm" } },
  setup: (p) => () => graphic(barcode(p.value, p.width, p.height)),
});
const Picture = defineComponent({
  props: ["src", "width", "height"],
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
export async function start({ entry, registry, width, height }) {
  let failed = false;
  const fail = (e) => {
    failed = true;
    notify({ error: String(e?.message || e) });
  };
  window.addEventListener("error", (e) => fail(e.message));
  window.addEventListener("unhandledrejection", (e) => fail(e.reason));
  try {
    const load = async (name) => (await import(/* @vite-ignore */ "file/" + name)).default;
    const app = createApp(await load(entry));
    app.config.errorHandler = fail;
    const labl = defineComponent({
      props: ["name", "rotate"],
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
    let timer;
    function capture() {
      if (failed) return;
      try {
        const nodes = Array.from(root.querySelectorAll("[data-print-label]"));
        if (root.querySelector("[data-print-label] [data-print-label]"))
          throw Error("Labels cannot be nested.");
        const classes = new Set();
        const serializer = new XMLSerializer();
        const labels = nodes.map((node) => {
          const copy = node.cloneNode(true);
          for (const el of [copy, ...copy.querySelectorAll("*")]) {
            for (const name of el.classList) classes.add(name);
            if (el.hasAttribute("style"))
              for (const prop of Array.from(el.style)) {
                const val = el.style.getPropertyValue(prop);
                el.style.setProperty(prop, printLength(val), el.style.getPropertyPriority(prop));
              }
          }
          return {
            xml: serializer.serializeToString(copy),
            name: node.getAttribute("data-print-label"),
            rotate: Number(node.dataset.rotate),
          };
        });
        notify({ labels, classes: [...classes] });
      } catch (e) {
        fail(e);
      }
    }
    app.mount(root);
    await nextTick();
    capture();
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(capture, 40);
    }).observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
  } catch (e) {
    fail(e);
  }
}
