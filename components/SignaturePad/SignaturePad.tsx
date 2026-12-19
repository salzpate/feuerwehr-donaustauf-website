'use client';

import { JSX, PointerEvent, useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/cn';

const LOGICAL_WIDTH = 600;
const LOGICAL_HEIGHT = 160;
const BACKGROUND_COLOR = '#ffffff';
const STROKE_COLOR = '#111827';
const STROKE_WIDTH = 2.25;

export interface SignaturePadProps {
  id: string;
  label: string;
  value: string;
  onChange: (dataUrl: string) => void;
  error?: string;
  required?: boolean;
  hint?: string;
}

function getCanvasPoint(canvas: HTMLCanvasElement, event: PointerEvent<HTMLCanvasElement>): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
  const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function fillBackground(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.save();
  ctx.fillStyle = BACKGROUND_COLOR;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function SignaturePad({ id, label, value, onChange, error, required = false, hint }: Readonly<SignaturePadProps>): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const hasStroke = Boolean(value) || isDrawing;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (value) {
      fillBackground(ctx, canvas.width, canvas.height);
      const image = new Image();
      image.onload = () => {
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      };
      image.src = value;
      return;
    }

    if (!isDrawingRef.current) {
      fillBackground(ctx, canvas.width, canvas.height);
    }
  }, [value]);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>): void => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);

    const point = getCanvasPoint(canvas, event);
    isDrawingRef.current = true;
    setIsDrawing(true);
    lastPointRef.current = point;

    ctx.strokeStyle = STROKE_COLOR;
    ctx.fillStyle = STROKE_COLOR;
    ctx.lineWidth = STROKE_WIDTH;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.arc(point.x, point.y, STROKE_WIDTH / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    event.preventDefault();
    const point = getCanvasPoint(canvas, event);
    const lastPoint = lastPointRef.current;

    if (lastPoint) {
      ctx.beginPath();
      ctx.moveTo(lastPoint.x, lastPoint.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }

    lastPointRef.current = point;
  };

  const finishStroke = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    isDrawingRef.current = false;
    setIsDrawing(false);
    lastPointRef.current = null;

    if (canvas && canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }

    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = (): void => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    fillBackground(ctx, canvas.width, canvas.height);
    setIsDrawing(false);
    onChange('');
  };

  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-paragraph dark:text-paragraph-dark">
          {label}
          {required && (
            <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <button
          type="button"
          onClick={handleClear}
          disabled={!hasStroke}
          className={cn(
            'text-xs font-medium underline transition-colors',
            hasStroke ? 'cursor-pointer text-link hover:text-red-800 dark:text-link-dark dark:hover:text-link-dark-hover' : 'cursor-not-allowed text-gray-400 dark:text-gray-600',
          )}
        >
          Unterschrift löschen
        </button>
      </div>

      {hint && (
        <p id={hintId} className="text-xs text-gray-600 dark:text-gray-400">
          {hint}
        </p>
      )}

      <div className={cn('relative overflow-hidden rounded-md border bg-white', error ? 'border-red-600 ring-1 ring-red-600' : 'border-gray-300 dark:border-gray-600')}>
        <canvas
          ref={canvasRef}
          id={id}
          width={LOGICAL_WIDTH}
          height={LOGICAL_HEIGHT}
          tabIndex={-1}
          aria-label={label}
          aria-describedby={describedBy}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="block h-36 w-full cursor-crosshair touch-none sm:h-40"
        />
        {!hasStroke && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-400 select-none" aria-hidden="true">
            Hier mit Maus oder Finger unterschreiben
          </div>
        )}
        <div className="pointer-events-none absolute right-6 bottom-5 left-6 border-b border-dashed border-gray-300" aria-hidden="true" />
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export default SignaturePad;
