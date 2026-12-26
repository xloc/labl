export const dpi = 300;
export const dots = (mm) => Math.round((mm * dpi) / 25.4);
export const millimeters = (px) => (px * 25.4) / dpi;

// Convert declaration values only. Selectors must retain their literal Tailwind classes.
const factors = {
  mm: dpi / 25.4,
  cm: dpi / 2.54,
  in: dpi,
  pt: dpi / 72,
  pc: dpi / 6,
  q: dpi / 101.6,
};
export function printLength(value) {
  return value.replace(
    /"[^"]*"|'[^']*'|(?<![\w.])(\d*\.?\d+)(mm|cm|in|pt|pc|q)\b/gi,
    (match, n, unit) => (unit ? n * factors[unit.toLowerCase()] + "px" : match),
  );
}
export function printCss(css) {
  return css.replace(
    /(^|[;{])([ \t\n]*(?:--)?[\w-]+:\s*)([^;{}]+)(?=[;}])/gm,
    (_, start, prop, value) => start + prop + printLength(value),
  );
}
