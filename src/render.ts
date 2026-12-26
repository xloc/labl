import { compile } from "tailwindcss";
import theme from "tailwindcss/theme.css?raw";
import reset from "tailwindcss/preflight.css?raw";

import { layout, placement, uprightPreview } from "./printLayout.ts";
import { dots, printCss } from "./units.ts";
import type { Snapshot } from "./sandbox.ts";

export type Page = Awaited<ReturnType<typeof render>> & { name: string };

export async function renderPages(
  { labels, classes }: Snapshot,
  styles: string[],
  width: number,
  height: number,
  round: boolean,
): Promise<Page[]> {
  if (!labels.length) return [];
  const compiler = await compile(theme + "\n" + reset + "\n@tailwind utilities;");
  const style = document.createElement("style");
  style.textContent = printCss(compiler.build(classes)) + "\n" + styles.map(printCss).join("\n");
  const css = new XMLSerializer().serializeToString(style);
  const pages = [];
  for (const { name, xml, rotate } of labels) {
    const content =
      '<div xmlns="http://www.w3.org/1999/xhtml" style="height:100%;width:100%;overflow:hidden;color:black;font-family:var(--font-sans, ui-sans-serif, system-ui, sans-serif);line-height:1.5">' +
      css +
      xml +
      "</div>";
    pages.push({ ...(await render(content, width, height, round, rotate)), name });
  }
  return pages;
}

async function render(xml: string, width: number, height: number, round: boolean, rotate: number) {
  const paper = dots(width),
    w = dots(Math.min(48, width)),
    h = dots(height);
  const box = layout(w, h, rotate);
  const svg = `<svg style="font-size:16px" xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}" viewBox="0 0 ${box.width} ${box.height}" preserveAspectRatio="none"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = paper;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas 2D is unavailable.");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, paper, h);
  const left = Math.floor((paper - w) / 2);
  if (round) {
    ctx.beginPath();
    ctx.arc(paper / 2, h / 2, paper / 2, 0, 2 * Math.PI);
    ctx.clip();
  }
  ctx.setTransform(...placement(w, left, box.rotate));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  const bitmap = ctx.getImageData(left, 0, w, h);
  const pixels = bitmap.data;
  let ink = false;
  for (let i = 0; i < pixels.length; i += 4) {
    const black = pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114 < 128;
    ink ||= black;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = black ? 0 : 255;
  }
  ctx.putImageData(bitmap, left, 0);
  const url = canvas.toDataURL();
  return { bitmap, url, ink, preview: uprightPreview(canvas, box.rotate, url) };
}
