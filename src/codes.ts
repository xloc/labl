import Matrix from "qrcode-terminal/vendor/QRCode/index.js";
import { dots } from "./units.ts";

type Length = string | number;
export interface Graphic {
  width: number;
  height: number;
  path: string;
}

export function length(value: Length) {
  const match = /^(\d*\.?\d+)(mm|cm|px)?$/.exec(String(value));
  if (!match) throw Error("Use px, mm or cm for code dimensions.");
  return Math.round(
    match[2] === "mm" ? dots(+match[1]) : match[2] === "cm" ? dots(+match[1] * 10) : +match[1],
  );
}

export function qr(value: string | number, size: Length): Graphic {
  const matrix = new Matrix(-1, 0); // M correction
  const bytes = new TextEncoder().encode(String(value));
  if (bytes.length > 2300) throw Error("QR value is too long.");
  matrix.addData(String.fromCharCode(...bytes));
  matrix.make();
  const width = length(size);
  const count = matrix.getModuleCount() + 8;
  const step = Math.floor(width / count);
  if (!step) throw Error("Increase QRCode size to fit this value.");
  const offset = Math.floor((width - count * step) / 2) + 4 * step;
  let path = "";
  for (let y = 0; y < count - 8; y++)
    for (let x = 0; x < count - 8; x++) {
      if (matrix.isDark(y, x))
        path +=
          "M" +
          (offset + x * step) +
          " " +
          (offset + y * step) +
          "h" +
          step +
          "v" +
          step +
          "h-" +
          step +
          "Z";
    }
  return { width, height: width, path };
}

// Code 128 symbol widths, alternating black and white runs.
const widths = (
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 " +
  "221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 " +
  "221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 " +
  "212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 " +
  "231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 " +
  "231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 " +
  "314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 " +
  "112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
  "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 " +
  "214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 " +
  "114131 311141 411131 211412 211214 211232 2331112"
).split(" ");
export function code128(value: string) {
  if (!/^[ -~]+$/.test(value)) throw Error("Barcode requires printable ASCII (Code 128 B).");
  const chars = Array.from(value, (c) => c.charCodeAt(0) - 32);
  return [104, ...chars, chars.reduce((s, n, i) => s + n * (i + 1), 104) % 103, 106];
}

export function barcode(value: string | number, w: Length, h: Length): Graphic {
  const symbols = code128(String(value));
  const width = length(w),
    height = length(h);
  const count = symbols.length * 11 + 22;
  const step = Math.floor(width / count);
  if (!step || !height) throw Error("Increase Barcode dimensions to fit this value.");
  let x = Math.floor((width - count * step) / 2) + 10 * step,
    path = "";
  for (const symbol of symbols) {
    let ink = true;
    for (const n of widths[symbol]) {
      const span = Number(n) * step;
      if (ink) path += "M" + x + " 0h" + span + "v" + height + "h-" + span + "Z";
      x += span;
      ink = !ink;
    }
  }
  return { width, height, path };
}
