import test from "node:test";
import assert from "node:assert/strict";
import { layout, placement, uprightPreview } from "./src/printLayout.ts";

test("mixed orientations keep the full sheet and undo only the feed rotation", (t) => {
  type Matrix = ReturnType<typeof placement>;
  type Point = readonly [number, number];
  const sheet = { width: 472, height: 236 } as HTMLCanvasElement;
  let inverse: Matrix | undefined;
  const ctx = {
    setTransform(...matrix: Matrix) {
      inverse = matrix;
    },
    drawImage(source: CanvasImageSource) {
      assert.equal(source, sheet);
    },
  };
  const canvas = { width: 0, height: 0, getContext: () => ctx, toDataURL: () => "upright" };
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "document");
  });
  const preview = uprightPreview(sheet, "90", "feed");
  assert.deepEqual(preview, { width: 236, height: 472, rotate: 90, url: "upright" });
  assert.deepEqual([canvas.width, canvas.height], [236, 472]);
  assert.ok(inverse);
  const map = ([a, b, c, d, e, f]: Matrix, [x, y]: Point): Point => [
    a * x + c * y + e,
    b * x + d * y + f,
  ];
  for (const point of [
    [0.5, 0.5],
    [235.5, 471.5],
    [0.5, 471.5],
    [235.5, 0.5],
  ] as const) {
    assert.deepEqual(map(inverse, map(placement(472, 0, 90), point)), point);
  }
  assert.deepEqual(uprightPreview(sheet, 0, "feed"), { ...sheet, rotate: 0, url: "feed" });
});

test("clockwise layout keeps physical head margins", () => {
  assert.deepEqual(layout(472, 236), { width: 472, height: 236, rotate: 0 });
  for (const rotate of ["90", 90]) {
    assert.deepEqual(layout(472, 236, rotate), { width: 236, height: 472, rotate: 90 });
    const [a, b, c, d, e, f] = placement(472, 12, rotate);
    const map = (x: number, y: number) => [a * x + c * y + e, b * x + d * y + f];
    assert.deepEqual(map(0.5, 0.5), [483.5, 0.5]);
    assert.deepEqual(map(235.5, 471.5), [12.5, 235.5]);
  }
  assert.throws(() => layout(472, 236, 180));
});
