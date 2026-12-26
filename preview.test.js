import test from "node:test";
import assert from "node:assert/strict";
import { layout, placement, uprightPreview } from "./src/printLayout.js";

test("mixed orientations keep the full sheet and undo only the feed rotation", (t) => {
  const sheet = { width: 472, height: 236 };
  let inverse;
  const ctx = {
    setTransform(...matrix) {
      inverse = matrix;
    },
    drawImage(source) {
      assert.equal(source, sheet);
    },
  };
  const canvas = { getContext: () => ctx, toDataURL: () => "upright" };
  globalThis.document = { createElement: () => canvas };
  t.after(() => {
    delete globalThis.document;
  });
  const preview = uprightPreview(sheet, "90", "feed");
  assert.deepEqual(preview, { width: 236, height: 472, rotate: 90, url: "upright" });
  assert.deepEqual([canvas.width, canvas.height], [236, 472]);
  const map = ([a, b, c, d, e, f], [x, y]) => [a * x + c * y + e, b * x + d * y + f];
  for (const point of [
    [0.5, 0.5],
    [235.5, 471.5],
    [0.5, 471.5],
    [235.5, 0.5],
  ]) {
    assert.deepEqual(map(inverse, map(placement(472, 0, 90), point)), point);
  }
  assert.deepEqual(uprightPreview(sheet, 0, "feed"), { ...sheet, rotate: 0, url: "feed" });
});

test("clockwise layout keeps physical head margins", () => {
  assert.deepEqual(layout(472, 236), { width: 472, height: 236, rotate: 0 });
  for (const rotate of ["90", 90]) {
    assert.deepEqual(layout(472, 236, rotate), { width: 236, height: 472, rotate: 90 });
    const [a, b, c, d, e, f] = placement(472, 12, rotate);
    const map = (x, y) => [a * x + c * y + e, b * x + d * y + f];
    assert.deepEqual(map(0.5, 0.5), [483.5, 0.5]);
    assert.deepEqual(map(235.5, 471.5), [12.5, 235.5]);
  }
  assert.throws(() => layout(472, 236, 180));
});
