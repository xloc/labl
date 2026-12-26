import { writeFileSync } from "node:fs";
import { mark } from "./fold.ts";
function svg(w: number, h: number, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}
let board = '<rect width="100%" height="100%" fill="white"/>';
for (const [i, angle] of [80, 75].entries()) {
  const x = i * 450 + 225;
  board += `<text x="${x}" y="44" font-family="Helvetica" font-size="20" fill="#46515f" text-anchor="middle">${angle}°</text>`;
  for (const green of [false, true]) {
    const icon = mark(angle, green);
    const y = green ? 357 : 78;
    const name = (green ? "green" : "blue") + "-" + angle;
    writeFileSync(
      new URL(name + ".svg", import.meta.url),
      svg(180, 128, `<g transform="translate(4 18)">${icon}</g>`),
    );
    board += `<g transform="translate(${x - 160} ${y}) scale(2)">${icon}</g>`;
  }
}
writeFileSync(new URL("folds.svg", import.meta.url), svg(900, 640, board));

let photo = '<rect width="100%" height="100%" fill="white"/>';
for (const green of [false, true]) {
  const icon = mark(75, green, 42, 9);
  const name = green ? "green" : "blue";
  const x = green ? 514 : 64;
  writeFileSync(
    new URL(name + "-peel.svg", import.meta.url),
    svg(166, 126, `<g transform="translate(4 22)">${icon}</g>`),
  );
  photo += `<g transform="translate(${x} 82) scale(2)">${icon}</g>
 <g transform="translate(${x + 62} 345) scale(.48)">${icon}</g>
 <text x="${x + 155}" y="392" font-family="Helvetica" font-weight="bold" font-size="66">labl</text>
 <g transform="translate(${x + 148} 455) scale(.16)">${icon}</g>`;
}
writeFileSync(new URL("peel.svg", import.meta.url), svg(900, 510, photo));

// Leave the photo study intact. Offset toward the lighter flap on white.
let balanced = '<rect width="100%" height="100%" fill="white"/>';
for (const green of [false, true]) {
  const name = green ? "green" : "blue";
  const icon = mark(75, green, 48, 15);
  const symbol = `<g transform="translate(19 27)">${icon}</g>`;
  writeFileSync(new URL(name + "-balanced.svg", import.meta.url), svg(176, 144, symbol));
  const center = green ? 666 : 234;
  balanced += `<g transform="translate(${center - 176} 16) scale(2)">${symbol}</g>
    <g transform="translate(${center - 115} 320) scale(.52)">${symbol}</g>
    <text x="${center - 16}" y="381" font-family="Helvetica" font-weight="bold" font-size="66" letter-spacing="-2">labl</text>`;
  for (const [i, size] of [48, 32, 24, 16].entries()) {
    const scale = size / 176;
    balanced += `<g transform="translate(${center - 93 + i * 62 - size / 2} ${459 - scale * 72}) scale(${scale})">${symbol}</g>`;
  }
}
writeFileSync(new URL("balanced.svg", import.meta.url), svg(900, 516, balanced));
