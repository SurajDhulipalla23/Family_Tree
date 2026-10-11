"use client";

import { useEffect, useRef, useState } from "react";
import { cropToJpeg } from "@/lib/photo";
import { centeredCrop, clampCrop, cropSide, MAX_ZOOM, zoomAt, type Crop } from "@/lib/photoCrop";
import { Modal } from "./Modal";

/** Width and height of the framing window on screen, in CSS pixels. */
const VIEW = 272;

type Point = { x: number; y: number };

/**
 * Lets someone frame a profile photo: drag to move it under the circle, pinch, scroll,
 * or use the slider to zoom. Hands back the framed square as a small JPEG.
 */
export function PhotoCropper({
  src,
  initialCrop,
  onDone,
  onCancel,
}: {
  /** Address of the chosen picture (an object URL). */
  src: string;
  /** Framing from last time, when re-adjusting the same picture. */
  initialCrop?: Crop | null;
  onDone: (photo: Blob, crop: Crop) => void;
  onCancel: () => void;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Fingers (or the mouse) currently down on the photo, by pointer id.
  const pointers = useRef(new Map<number, Point>());

  const ready = dims !== null && crop !== null;

  function update(change: (c: Crop, w: number, h: number) => Crop) {
    if (!dims) return;
    setCrop((c) => (c ? clampCrop(change(c, dims.w, dims.h), dims.w, dims.h) : c));
  }

  /** Where a screen point sits in the window: -0.5 at the left/top edge, 0.5 at the right/bottom. */
  function fraction(el: HTMLElement, p: Point) {
    const box = el.getBoundingClientRect();
    return { fx: (p.x - box.left) / box.width - 0.5, fy: (p.y - box.top) / box.height - 0.5 };
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = { x: e.clientX, y: e.clientY };
    const el = e.currentTarget;
    const scale = VIEW / el.getBoundingClientRect().width; // 1 unless the page is zoomed

    if (pointers.current.size === 1) {
      const dx = (now.x - before.x) * scale;
      const dy = (now.y - before.y) * scale;
      // Dragging the photo right moves the window left across it.
      update((c, w, h) => {
        const perPixel = cropSide(c, w, h) / VIEW;
        return { ...c, cx: c.cx - dx * perPixel, cy: c.cy - dy * perPixel };
      });
    } else if (pointers.current.size === 2) {
      const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)![1];
      const was = Math.hypot(before.x - other.x, before.y - other.y);
      const is = Math.hypot(now.x - other.x, now.y - other.y);
      const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
      const { fx, fy } = fraction(el, middle);
      if (was > 0) update((c, w, h) => zoomAt(c, c.zoom * (is / was), fx, fy, w, h));
    }
    pointers.current.set(e.pointerId, now);
  }

  function onPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 0.2 : 0.05; // share of the window per press
    const move: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (move[e.key]) {
      e.preventDefault();
      const [mx, my] = move[e.key];
      update((c, w, h) => ({ ...c, cx: c.cx + mx * step * cropSide(c, w, h), cy: c.cy + my * step * cropSide(c, w, h) }));
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      update((c, w, h) => zoomAt(c, c.zoom * 1.1, 0, 0, w, h));
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      update((c, w, h) => zoomAt(c, c.zoom / 1.1, 0, 0, w, h));
    }
  }

  // Scrolling over the photo zooms it. Attached by hand because React's own wheel
  // listener is passive and so cannot stop the page behind from scrolling.
  const viewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = viewRef.current;
    if (!el || !dims) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = el.getBoundingClientRect();
      const fx = (e.clientX - box.left) / box.width - 0.5;
      const fy = (e.clientY - box.top) / box.height - 0.5;
      setCrop((c) => (c ? zoomAt(c, c.zoom * Math.exp(-e.deltaY * 0.0015), fx, fy, dims.w, dims.h) : c));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [dims]);

  async function done() {
    if (!imgRef.current || !crop) return;
    setBusy(true);
    try {
      onDone(await cropToJpeg(imgRef.current, crop), crop);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  // Size and place the whole picture so the chosen square fills the window.
  const shown = ready ? VIEW / cropSide(crop, dims.w, dims.h) : 0;
  const imgStyle: React.CSSProperties = ready
    ? {
        width: dims.w * shown,
        height: dims.h * shown,
        left: VIEW / 2 - crop.cx * shown,
        top: VIEW / 2 - crop.cy * shown,
      }
    : { opacity: 0 };

  return (
    <Modal title="Frame your photo" onClose={onCancel}>
      {failed ? (
        <div>
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
            That photo couldn&apos;t be opened. Try a different one, such as a JPG or PNG.
          </p>
          <div className="mt-5 flex justify-end">
            <button type="button" className="btn-ghost" onClick={onCancel}>
              Close
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div
            ref={viewRef}
            role="group"
            aria-label="Photo framing. Drag to move, or use the arrow keys. Plus and minus zoom."
            tabIndex={0}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onKeyDown={onKeyDown}
            style={{ width: VIEW, height: VIEW }}
            className="relative mx-auto cursor-grab touch-none overflow-hidden rounded-2xl bg-surface-2 select-none active:cursor-grabbing"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local picture being framed */}
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => {
                const w = e.currentTarget.naturalWidth;
                const h = e.currentTarget.naturalHeight;
                if (!w || !h) return setFailed(true);
                setDims({ w, h });
                setCrop(clampCrop(initialCrop ?? centeredCrop(w, h), w, h));
              }}
              onError={() => setFailed(true)}
              style={imgStyle}
              className="pointer-events-none absolute max-w-none"
            />
            {/* The circle that will be kept; everything outside it is dimmed. */}
            <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(4,22,15,0.6)] ring-2 ring-white/90 ring-inset" />
          </div>

          <div className="mx-auto mt-5 flex items-center gap-3" style={{ maxWidth: VIEW }}>
            <span aria-hidden className="text-xs text-ink-3">
              −
            </span>
            <input
              type="range"
              aria-label="Zoom"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              disabled={!ready}
              value={crop?.zoom ?? 1}
              onChange={(e) => update((c, w, h) => zoomAt(c, Number(e.target.value), 0, 0, w, h))}
              className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
            />
            <span aria-hidden className="text-lg leading-none text-ink-3">
              +
            </span>
          </div>
          <p className="mt-3 text-center text-sm text-ink-3">Drag to move. Pinch, scroll, or use the slider to zoom.</p>

          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className="btn-primary" disabled={!ready || busy} onClick={done}>
              {busy ? "Saving…" : "Use photo"}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
