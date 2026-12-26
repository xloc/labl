import test from "node:test";
import assert from "node:assert/strict";
import { fold } from "./fold.ts";
type Point = readonly [number, number];

for (const angle of [75, 80])
  test("paper reflection at " + angle + " degrees", () => {
    const {
      matrix: [a, b, c, d, e, f],
      x,
      bottom,
    } = fold(angle);
    const map = ([u, v]: Point): Point => [a * u + c * v + e, b * u + d * v + f];
    const distance = ([u, v]: Point, [s, t]: Point) => Math.hypot(u - s, v - t);
    for (const p of [
      [x, 0],
      [bottom, 100],
    ] as const)
      assert.ok(distance(p, map(p)) < 1e-9);
    const top = map([200, 0]),
      end = map([200, 100]);
    assert.ok(Math.abs(distance(top, end) - 100) < 1e-9);
    assert.ok(top[1] < 0 && end[1] < 100);
    assert.ok(Math.abs(a * d - b * c + 1) < 1e-9);
  });
