export type Context = CanvasRenderingContext2D;
type Point = [number, number];
const width = 480;
const { round } = Math;

export function random(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}

function blend(a: string, b: string, t: number) {
  const rgb = [1, 3, 5].map(i => {
    const value = parseInt(a.slice(i, i + 2), 16);
    return round(value + (parseInt(b.slice(i, i + 2), 16) - value) * t);
  });
  return "rgb(" + rgb.join(",") + ")";
}

export function brush(c: Context) {
  function rect(color: string, x: number, y: number, w = 1, h = 1) {
    c.fillStyle = color;
    c.fillRect(round(x), round(y), round(w), round(h));
  }
  function line(color: string, x: number, y: number, u: number, v: number) {
    const steps = Math.max(1, round(Math.max(Math.abs(x - u), Math.abs(y - v))));
    for (let i = 0; i <= steps; i++) rect(color, x + (u - x) * i / steps, y + (v - y) * i / steps);
  }
  function oval(color: string, x: number, y: number, rx: number, ry = rx) {
    for (let dy = -ry; dy <= ry; dy++) {
      const dx = round((rx + .25) * Math.sqrt(1 - (dy / (ry + .25)) ** 2));
      rect(color, x - dx, y + dy, dx * 2 + 1);
    }
  }
  function poly(color: string, points: Point[]) {
    const ys = points.map(p => p[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const xs: number[] = [];
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 > y) !== (y2 > y)) xs.push(x1 + (x2 - x1) * (y - y1) / (y2 - y1));
      });
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i += 2) rect(color, xs[i - 1], y, xs[i] - xs[i - 1] + 1);
    }
  }
  function wash(y: number, bottom: number, colors: string[]) {
    for (let j = y; j < bottom; j += 2) {
      const t = (j - y) / (bottom - y) * (colors.length - 1);
      const i = Math.floor(t);
      rect(blend(colors[i], colors[i + 1], t - i), 0, j, width, 2);
    }
  }
  return { rect, line, oval, poly, wash };
}
