'use client';

import { useEffect, useRef, useState } from 'react';
import { drawSky } from '@/lib/sky/engine';
import { TOP, type View } from '@/lib/sky/view';

interface Props { view: View; facing: number; now: number | null; path: [number, number][]; red: boolean }

// A canvas, because the whole sky moves: a few hundred stars are drawn again on every frame.
export function Sky({ view, facing, now, path, red }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState([0, 0]);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setSize([Math.round(entry.contentRect.width), Math.round(entry.contentRect.height)]));
    watch.observe(canvas.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const element = canvas.current!;
    const [width, height] = size;
    const pen = element.getContext('2d');
    if (!pen || !width) return;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    if (element.width !== width * scale || element.height !== height * scale) {
      element.width = width * scale;
      element.height = height * scale;
    }
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.clearRect(0, 0, width, height);
    if (now === null) return;
    const style = getComputedStyle(element);
    const colour = (name: string) => style.getPropertyValue(name);
    const left = (x: number) => x * width;
    const down = (altitude: number) => (1 - altitude / TOP) * height;
    const { stars, lines } = drawSky({ ...view, facing }, now);

    pen.lineWidth = 1;
    pen.strokeStyle = colour('--ink');
    pen.globalAlpha = 0.28;
    pen.beginPath();
    for (const [x1, y1, x2, y2] of lines) {
      pen.moveTo(left(x1), down(y1));
      pen.lineTo(left(x2), down(y2));
    }
    pen.stroke();
    pen.globalAlpha = 1;

    const colours = [colour('--star-warm'), colour('--star-cream'), colour('--star-blue'), colour('--star')];
    for (const [x, y, magnitude, tone] of stars) {
      pen.fillStyle = colours[tone > 1.2 ? 0 : tone > 0.7 ? 1 : tone < 0 ? 2 : 3];
      pen.beginPath();
      pen.arc(left(x), down(y), Math.max(0.7, 3.6 - magnitude * 0.62), 0, 7);
      pen.fill();
    }

    // The way one object takes through the evening.
    if (path.length > 1) {
      pen.strokeStyle = colour('--lamp');
      pen.lineWidth = 2;
      pen.lineCap = 'round';
      pen.setLineDash([1, 8]);
      pen.beginPath();
      path.forEach(([x, y], index) => (index && Math.abs(x - path[index - 1][0]) < 0.5 ? pen.lineTo(left(x), down(y)) : pen.moveTo(left(x), down(y))));
      pen.stroke();
      pen.setLineDash([]);
    }
    element.dataset.ready = '';
  }, [view, facing, now, path, size, red]);

  return <canvas ref={canvas} className="sky" aria-hidden="true" />;
}
