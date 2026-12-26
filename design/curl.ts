import { fold, mark } from "./fold.ts";
import { writeFileSync } from "node:fs";

// Orthographic view of a 180° cylindrical bend. Distance along the axis
// is unchanged. A half-circle of paper replaces the sharp crease.
export function curl(radius: number, inset = 48) {
  if (!radius) return mark(75, false, inset, 15);
  const {
    x,
    bottom,
    matrix: [a, b, c, d, e, f],
  } = fold(75, inset, 15);
  const nx = Math.sin((75 * Math.PI) / 180),
    ny = Math.cos((75 * Math.PI) / 180);
  const limit = (radius * Math.PI) / 2;
  if (limit / nx > inset - 15 || limit / nx > bottom - 15)
    throw Error("Bend overlaps rounded corners");
  const n = (v: number) => +v.toFixed(3);
  const reflect = (u: number, v: number) => [n(a * u + c * v + e), n(b * u + d * v + f)].join(" ");
  function edge(y: number, side: -1 | 1, reverse: boolean) {
    const base = y ? bottom : x;
    const points = [];
    for (let i = 0; i <= 48; i++) {
      const t = (limit * i) / 48;
      const offset = radius * Math.cos(t / radius) - limit - side * t;
      points.push(n(base + (side * t) / nx + nx * offset) + " " + n(y + ny * offset));
    }
    return (reverse ? points.reverse() : points).join(" L");
  }
  const front = `M15 0 H${n(x - limit / nx)} L${edge(0, -1, true)} L${edge(100, -1, false)} H15 A15 15 0 0 1 0 85 V15 A15 15 0 0 1 15 0Z`;
  const back = `M${edge(0, 1, false)} L${reflect(185, 0)} A15 15 0 0 0 ${reflect(200, 15)} L${reflect(200, 85)} A15 15 0 0 0 ${reflect(185, 100)} L${edge(100, 1, true)} Z`;
  return `<path fill="#304760" d="${front}"/><path fill="#afc6ff" d="${back}"/>`;
}
const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
// A drawn alternative with a bowed silhouette for legibility at icon sizes.
const soft = `<path fill="#304760" d="M15 0H128Q140 0 138 12L117 89Q111 100 100 100H15A15 15 0 0 1 0 85V15A15 15 0 0 1 15 0Z"/>
<path fill="#afc6ff" d="M117 89C130 65 145 35 145 12C145 4 143 0 135 -5L115 -16.55A15 15 0 0 0 94.45 -11L59.45 49.6A15 15 0 0 0 65 70.1L96 88C106 94 113 95 117 89Z"/>`;
let board = '<rect width="100%" height="100%" fill="white"/>';
for (const [i, r] of [0, 18, 20].entries()) {
  const icon = i === 2 ? soft : curl(r);
  const x = 180 + i * 350;
  board += `<text x="${x}" y="49" text-anchor="middle" font-family="Helvetica" font-size="17" fill="#526378">${["Original", "A", "B"][i]}</text>`;
  for (const [size, y] of [
    [1.94, 115],
    [0.48, 378],
    [0.18, 478],
    [0.1, 532],
  ]) {
    board += `<g transform="translate(${x - (69 - r * 0.2) * size - (y === 378 ? 55 : 0)} ${y}) scale(${size})">${icon}</g>`;
  }
  board += `<text x="${x - 4}" y="419" font-family="Helvetica" font-size="51" font-weight="bold" letter-spacing="-2">labl</text>`;
  if (r)
    writeFileSync(
      new URL(i === 2 ? "curl-soft.svg" : "curl-" + r + ".svg", import.meta.url),
      svg(176, 144, `<g transform="translate(${19 + r * 0.2} 27)">${icon}</g>`),
    );
}
writeFileSync(new URL("curl-study.svg", import.meta.url), svg(1060, 570, board));

let study = '<rect width="100%" height="100%" fill="#fff"/>';
for (const [i, [r, inset]] of [
  [18, 48],
  [24, 62],
  [28, 62],
].entries()) {
  const icon = curl(r, inset);
  const x = 175 + i * 350;
  const end =
    200 -
    inset -
    100 / Math.tan((75 * Math.PI) / 180) -
    Math.sin((75 * Math.PI) / 180) * r * (Math.PI / 2 - 1);
  const center = end * 0.555;
  const filename = "peel-r" + r;
  study += `<text x="${x}" y="39" text-anchor="middle" font-family="Helvetica" font-size="17" fill="#34455e">${["A", "A1", "A2"][i]} · R${r}</text>
 <g transform="translate(${x - center * 2} 105) scale(2)">${icon}</g>
 <clipPath id="crop${i}"><rect x="${x - 155}" y="359" width="310" height="176" rx="15"/></clipPath>
 <g clip-path="url(#crop${i})"><rect x="${x - 155}" y="359" width="310" height="176" fill="#f4f6fa"/>
 <g transform="translate(${x + 88 - end * 7} -193) scale(7)">${icon}</g></g>
 <g transform="translate(${x - 72 - center * 0.45} 590) scale(.45)">${icon}</g>
 <text x="${x - 26}" y="630" font-family="Helvetica" font-size="52" font-weight="bold" letter-spacing="-2">labl</text>
 <g transform="translate(${x + 93 - center * 0.18} 603) scale(.18)">${icon}</g>`;
  if (i)
    writeFileSync(
      new URL(filename + ".svg", import.meta.url),
      svg(152, 144, `<g transform="translate(${76 - center} 32)">${icon}</g>`),
    );
}
writeFileSync(new URL("radius.svg", import.meta.url), svg(1050, 680, study));
