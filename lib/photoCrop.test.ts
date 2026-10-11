import assert from "node:assert/strict";
import { test } from "node:test";
import { centeredCrop, clampCrop, cropRect, MAX_ZOOM, zoomAt } from "./photoCrop.ts";

test("an untouched landscape photo keeps its middle square", () => {
  assert.deepEqual(cropRect(centeredCrop(4000, 3000), 4000, 3000), { sx: 500, sy: 0, side: 3000 });
});

test("an untouched portrait photo keeps its middle square", () => {
  assert.deepEqual(cropRect(centeredCrop(3000, 4000), 3000, 4000), { sx: 0, sy: 500, side: 3000 });
});

test("zooming in keeps a smaller square around the same centre", () => {
  assert.deepEqual(cropRect({ cx: 2000, cy: 1500, zoom: 2 }, 4000, 3000), { sx: 1250, sy: 750, side: 1500 });
});

test("dragging past an edge stops at the edge", () => {
  assert.deepEqual(cropRect({ cx: -900, cy: 99999, zoom: 2 }, 4000, 3000), { sx: 0, sy: 1500, side: 1500 });
  // At zoom 1 the short side has no room to move at all.
  assert.equal(clampCrop({ cx: 2000, cy: 10, zoom: 1 }, 4000, 3000).cy, 1500);
});

test("zoom stays between 1 and the maximum", () => {
  assert.equal(clampCrop({ cx: 0, cy: 0, zoom: 0.2 }, 100, 100).zoom, 1);
  assert.equal(clampCrop({ cx: 0, cy: 0, zoom: 50 }, 100, 100).zoom, MAX_ZOOM);
});

test("zooming at a point keeps that point of the picture where it was", () => {
  const w = 4000;
  const h = 3000;
  const start = { cx: 2000, cy: 1500, zoom: 1.5 };
  const fx = 0.25;
  const fy = -0.3;
  const spot = (c: typeof start) => {
    const side = Math.min(w, h) / c.zoom;
    return [c.cx + fx * side, c.cy + fy * side];
  };
  const [x0, y0] = spot(start);
  const [x1, y1] = spot(zoomAt(start, 3, fx, fy, w, h));
  assert.ok(Math.abs(x0 - x1) < 1e-9 && Math.abs(y0 - y1) < 1e-9);
});

test("zooming out near an edge pulls the window back inside the picture", () => {
  const out = zoomAt({ cx: 3900, cy: 2900, zoom: 4 }, 1, 0, 0, 4000, 3000);
  assert.deepEqual(cropRect(out, 4000, 3000), { sx: 1000, sy: 0, side: 3000 });
});
