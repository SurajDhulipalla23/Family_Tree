// The maths behind framing a profile photo: a square window onto the picture, described
// by where its centre sits on the picture (in the picture's own pixels) and how far it is
// zoomed in. Zoom 1 shows as much as fits, i.e. the picture's whole shorter side.

export type Crop = { cx: number; cy: number; zoom: number };

export const MAX_ZOOM = 4;

export function centeredCrop(width: number, height: number): Crop {
  return { cx: width / 2, cy: height / 2, zoom: 1 };
}

/** Side of the square window, in picture pixels. */
export function cropSide(crop: Crop, width: number, height: number) {
  return Math.min(width, height) / crop.zoom;
}

/** Keeps the zoom in range and the window inside the picture, so no blank edge can show. */
export function clampCrop(crop: Crop, width: number, height: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  const half = Math.min(width, height) / zoom / 2;
  return {
    zoom,
    cx: Math.min(width - half, Math.max(half, crop.cx)),
    cy: Math.min(height - half, Math.max(half, crop.cy)),
  };
}

/** The part of the picture to keep: top-left corner and side, in picture pixels. */
export function cropRect(crop: Crop, width: number, height: number) {
  const c = clampCrop(crop, width, height);
  const side = cropSide(c, width, height);
  return { sx: c.cx - side / 2, sy: c.cy - side / 2, side };
}

/**
 * Zooms while keeping the same spot of the picture under the pointer or between the
 * fingers. fx and fy say where that spot is in the window, from -0.5 (left/top edge)
 * to 0.5 (right/bottom edge), with 0 at the centre.
 */
export function zoomAt(crop: Crop, zoom: number, fx: number, fy: number, width: number, height: number): Crop {
  const before = cropSide(crop, width, height);
  const next = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const after = Math.min(width, height) / next;
  return clampCrop(
    { zoom: next, cx: crop.cx + fx * (before - after), cy: crop.cy + fy * (before - after) },
    width,
    height,
  );
}
