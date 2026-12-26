// The sheet is 200 × 100. The crease crosses both straight horizontal edges.
// Angle is measured counterclockwise from horizontal in paper coordinates.
export function fold(angle: number, inset = 28, r = 16) {
  const a = (angle * Math.PI) / 180;
  const x = 200 - inset,
    bottom = x - 100 / Math.tan(a);
  if (!(angle > 0 && angle <= 90 && r > 0 && r <= 50 && inset >= r && bottom >= r))
    throw Error("Crease must cross both straight edges");
  const c = Math.cos(2 * a),
    s = -Math.sin(2 * a);
  // Reflection in the line through (x, 0) in direction (cos a, -sin a).
  const matrix = [c, s, s, -c, x * (1 - c), -s * x] as const;
  const front = `M${x} 0 H${r} A${r} ${r} 0 0 0 0 ${r} V${100 - r} A${r} ${r} 0 0 0 ${r} 100 H${bottom} Z`;
  const back = `M${x} 0 H${200 - r} A${r} ${r} 0 0 1 200 ${r} V${100 - r} A${r} ${r} 0 0 1 ${200 - r} 100 H${bottom} Z`;
  return { front, back, matrix, x, bottom };
}
export function mark(angle: number, green = false, inset = 28, r = 16) {
  const { front, back, matrix } = fold(angle, inset, r);
  return `<path fill="${green ? "#185d49" : "#304760"}" d="${front}"/><path fill="${green ? "#a6e1c9" : "#afc6ff"}" d="${back}" transform="matrix(${matrix.join(" ")})"/>`;
}
