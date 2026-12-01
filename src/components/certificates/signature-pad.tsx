"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Eraser, Undo2 } from "lucide-react";

/** Ink colour, matching the printed text on the certificate. */
const INK = "#11111a";

type Point = { x: number; y: number; w: number };

/**
 * Sign with the mouse, a finger or a stylus.
 *
 * Strokes are drawn through the midpoints between samples so the line comes
 * out smooth rather than a chain of straight segments, and the line thickens
 * where the pointer reports pressure or moves slowly — which is what makes a
 * drawn signature look written rather than traced.
 *
 * The canvas itself stays transparent: only the ink is saved, so the
 * signature sits on the certificate's rule with no white box around it.
 */
export function SignaturePad({
  onSave,
  busy,
  height = 200,
}: {
  onSave: (dataUrl: string) => void;
  busy?: boolean;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const current = useRef<Point[]>([]);
  const drawing = useRef(false);
  const dpr = useRef(1);
  const [hasInk, setHasInk] = useState(false);

  /** Redraw every stroke — used after undo and clear. */
  const repaint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;

    for (const stroke of strokes.current) {
      if (stroke.length === 1) {
        ctx.beginPath();
        ctx.fillStyle = INK;
        ctx.arc(stroke[0].x, stroke[0].y, stroke[0].w / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      for (let i = 1; i < stroke.length; i++) {
        const a = stroke[i - 1];
        const b = stroke[i];
        ctx.beginPath();
        ctx.lineWidth = b.w;
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }, []);

  // Size the backing store to the device pixel ratio so the line is crisp and
  // the saved image has enough resolution to print.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    dpr.current = ratio;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    repaint();
  }, [repaint]);

  function pointFrom(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const ratio = dpr.current;
    // A real pen reports pressure; a mouse always reports 0.5, so the stroke
    // stays an even weight there instead of jumping about.
    const pressure = e.pressure > 0 && e.pressure !== 0.5 ? e.pressure : 0.5;
    return {
      x: (e.clientX - rect.left) * ratio,
      y: (e.clientY - rect.top) * ratio,
      w: (1.6 + pressure * 2.6) * ratio,
    };
  }

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    current.current = [pointFrom(e)];
    strokes.current.push(current.current);
    setHasInk(true);
    repaint();
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const point = pointFrom(e);
    const previous = current.current[current.current.length - 1];
    // Drop samples that have barely moved, so the curve stays smooth.
    if (Math.hypot(point.x - previous.x, point.y - previous.y) < 1) return;
    current.current.push(point);
    repaint();
  }

  function end() {
    drawing.current = false;
    current.current = [];
  }

  function clear() {
    strokes.current = [];
    current.current = [];
    setHasInk(false);
    repaint();
  }

  function undo() {
    strokes.current.pop();
    setHasInk(strokes.current.length > 0);
    repaint();
  }

  /** Crop to the ink before saving, so the signature is not mostly empty space. */
  function save() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const { width, height: h } = canvas;
    const { data } = ctx.getImageData(0, 0, width, h);
    let minX = width;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return; // nothing drawn

    const pad = Math.round(8 * dpr.current);
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(width - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);

    const out = document.createElement("canvas");
    out.width = maxX - minX + 1;
    out.height = maxY - minY + 1;
    out
      .getContext("2d")!
      .drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);

    onSave(out.toDataURL("image/png"));
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-[var(--line)] bg-white">
        <canvas
          ref={canvasRef}
          style={{ height, touchAction: "none" }}
          className="block w-full cursor-crosshair"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
        />
        {/* The line you sign on, and the prompt — both purely visual. */}
        <div className="pointer-events-none absolute inset-x-8 bottom-9 border-b border-dashed border-zinc-300" />
        {!hasInk && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
            Sign here — draw with your mouse, finger or pen
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={undo}
            disabled={!hasInk || busy}
            className="h-8 px-2.5 text-xs"
          >
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={clear}
            disabled={!hasInk || busy}
            className="h-8 px-2.5 text-xs"
          >
            <Eraser className="h-3.5 w-3.5" /> Clear
          </Button>
        </div>
        <Button type="button" onClick={save} disabled={!hasInk || busy}>
          {busy ? "Saving…" : "Save signature"}
        </Button>
      </div>
    </div>
  );
}
