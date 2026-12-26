import * as React from "react";
import { Button } from "@/components/ui/button";
import { isSafeSignature } from "@/lib/dp-validation";

/** The pad is always light, whatever theme people picked. */
const INK = "#000000";

/**
 * Pointer-based signature pad.
 * - Works with mouse, stylus and touch (pointer events + touchAction: none) on
 *   iOS Safari and Android Chrome.
 * - Redraws on container resize without changing layout height (no layout shift).
 * - Keyboard/assistive-tech users get an equivalent typed signature fallback.
 */
export function SignaturePad({
  onChange,
  height = 180,
  typedName = "",
}: {
  onChange: (dataUrl: string | null) => void;
  height?: number;
  typedName?: string;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const strokes = React.useRef<Array<Array<{ x: number; y: number }>>>([]);
  const drawing = React.useRef(false);
  const [hasInk, setHasInk] = React.useState(false);

  const configure = React.useCallback((ctx: CanvasRenderingContext2D, ratio: number) => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
  }, []);

  const redraw = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const rect = canvas.getBoundingClientRect();
    const nextWidth = Math.max(1, Math.round(rect.width * ratio));
    const nextHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
      canvas.width = nextWidth;
      canvas.height = nextHeight;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    configure(ctx, ratio);
    for (const stroke of strokes.current) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0]!.x, stroke[0]!.y);
      for (const p of stroke.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }, [configure, height]);

  React.useEffect(() => {
    redraw();
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => redraw());
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [redraw]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const emit = () => {
    const url = canvasRef.current?.toDataURL("image/png") ?? null;
    onChange(url && isSafeSignature(url) ? url : null);
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    strokes.current = [...strokes.current, [pos(e)]];
    redraw();
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    e.preventDefault();
    const current = strokes.current[strokes.current.length - 1];
    if (!current) return;
    current.push(pos(e));
    redraw();
    if (!hasInk) setHasInk(true);
  };

  const end = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    drawing.current = false;
    if (e && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const inked = strokes.current.some((s) => s.length > 1);
    setHasInk(inked);
    if (inked) emit();
    else onChange(null);
  };

  const clear = () => {
    strokes.current = [];
    setHasInk(false);
    redraw();
    onChange(null);
  };

  /** Accessible alternative: render the typed legal name as the signature mark. */
  const useTypedSignature = () => {
    const canvas = canvasRef.current;
    const name = typedName.trim();
    if (!canvas || name.length < 2) return;
    strokes.current = [];
    redraw();
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = INK;
    ctx.font = "italic 34px Georgia, serif";
    ctx.textBaseline = "middle";
    ctx.fillText(name.slice(0, 40), 24, height / 2);
    setHasInk(true);
    emit();
  };

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-2xl bg-neutral-100" style={{ height }}>
        <canvas
          ref={canvasRef}
          style={{ height, width: "100%", touchAction: "none" }}
          className="block cursor-crosshair"
          role="img"
          aria-label="Signature drawing area. Draw with your finger, stylus or mouse, or use the type-my-signature button."
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerLeave={end}
        />
        {!hasInk && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-neutral-600">
            Sign here
          </p>
        )}
        <div className="pointer-events-none absolute bottom-3 left-4 right-4 border-b border-dashed border-neutral-400" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
        <span role="status" aria-live="polite">
          {hasInk ? "Signed" : ""}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 min-w-11"
            disabled={typedName.trim().length < 2}
            onClick={useTypedSignature}
          >
            Type my signature
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 min-w-11"
            onClick={clear}
          >
            Clear
          </Button>
        </div>
      </div>
    </div>
  );
}
