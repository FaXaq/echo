import { readFileSync, writeFileSync } from "node:fs";
import opentype from "opentype.js";

const font = opentype.parse(new Uint8Array(readFileSync(process.argv[2])).buffer);
const INK = "#1d161e";
const SIZE = 100;
const TRACK = -0.04;
const BASE = 100;
const s = SIZE / font.unitsPerEm;

type Item = { ch: string; x: number; op: number };
type Copies = [offsetEm: number, opacity: number][];

const glyph = (ch: string) => font.charToGlyph(ch);
const num = (v: number) => v.toFixed(2).replace(/\.?0+$/, "");
const write = (name: string, content: string) => writeFileSync(name, content);

function path(ch: string, x: number) {
  let out = "";
  let lastX: number | undefined;
  let lastY: number | undefined;
  // opentype.js leaves contours open, so close each one before the next M and at the end.
  for (const c of glyph(ch).getPath(x, BASE, SIZE).commands) {
    if (c.type === "Z") continue;
    if (c.type === "M") out += `${out ? "Z" : ""}M${num(c.x)} ${num(c.y)}`;
    else if (c.type === "L") {
      if (c.x === lastX && c.y === lastY) continue;
      if (c.x === lastX) out += `V${num(c.y)}`;
      else if (c.y === lastY) out += `H${num(c.x)}`;
      else out += `L${num(c.x)} ${num(c.y)}`;
    } else if (c.type === "Q") out += `Q${num(c.x1)} ${num(c.y1)} ${num(c.x)} ${num(c.y)}`;
    else out += `C${num(c.x1)} ${num(c.y1)} ${num(c.x2)} ${num(c.y2)} ${num(c.x)} ${num(c.y)}`;
    [lastX, lastY] = [c.x, c.y];
  }
  return `${out}Z`;
}

function layout(text: string, copies: Copies) {
  const items: Item[] = [];
  let x = 0;
  const advance = (ch: string) => (glyph(ch).advanceWidth ?? 0) * s + TRACK * SIZE;
  for (const ch of text) {
    items.push({ ch, x, op: 1 });
    x += advance(ch);
  }
  const last = text.at(-1) ?? "";
  for (const [offset, op] of copies) {
    x += offset * SIZE;
    items.push({ ch: last, x, op });
    x += advance(last);
  }
  return items;
}

function bbox(items: Item[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const { ch, x } of items) {
    const b = glyph(ch).getBoundingBox();
    xs.push(x + b.x1 * s, x + b.x2 * s);
    ys.push(BASE - b.y2 * s, BASE - b.y1 * s);
  }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function viewBox(items: Item[], pad = 2) {
  const [x0, y0, x1, y1] = bbox(items);
  return [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad]
    .map((v) => v.toFixed(2))
    .join(" ");
}

function mix(fg: string, bg: string, a: number) {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [f, b] = [rgb(fg), rgb(bg)];
  return `#${b
    .map((v, i) =>
      Math.round(v + (f[i] - v) * a)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

// Back to front: the faintest copy first, so each letter covers the one behind it.
const group = (items: Item[], color: string, bg: string) =>
  `<g>${items
    .toReversed()
    .map(
      ({ ch, x, op }) =>
        `<path fill="${op === 1 ? color : mix(color, bg, op)}" d="${path(ch, x)}"/>`,
    )
    .join("")}</g>`;

function wordmark(name: string, copies: Copies, color: string, bg = "#ffffff") {
  const items = layout("echo", copies);
  write(
    name,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox(items)}" role="img" aria-label="Echo"><title>Echo</title>${group(items, color, bg)}</svg>\n`,
  );
}

function icon(name: string, copies: Copies, size: number, radius: number, fillRatio: number) {
  const items = layout("o", copies);
  const [x0, y0, x1, y1] = bbox(items);
  const k = (size * fillRatio) / (x1 - x0);
  const tx = (size - (x1 - x0) * k) / 2 - x0 * k;
  const ty = (size - (y1 - y0) * k) / 2 - y0 * k;
  write(
    name,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Echo"><title>Echo</title>` +
      `<rect width="${size}" height="${size}" rx="${radius}" fill="${INK}"/>` +
      `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k.toFixed(4)})">${group(items, "#ffffff", INK)}</g></svg>\n`,
  );
}

function component(name: string, text: string) {
  const items = layout(text, FULL);
  const fills: Record<number, string> = { 1: "FRONT", 0.4: "ECHO_1", 0.16: "ECHO_2" };
  const paths = items
    .toReversed()
    .map(({ ch, x, op }) => `      <path style={{ fill: ${fills[op]} }} d="${path(ch, x)}" />`)
    .join("\n");
  return `export function ${name}(props: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="${viewBox(items)}" role="img" aria-label="Echo" {...props}>
${paths}
    </svg>
  );
}
`;
}

const FULL: Copies = [
  [-0.34, 0.4],
  [-0.34, 0.16],
];

wordmark("echo-logo.svg", FULL, INK);
wordmark("echo-logo-white.svg", FULL, "#ffffff", INK);
icon("echo-app-icon.svg", FULL, 512, 112, 0.68);
icon("echo-favicon.svg", FULL, 32, 7, 0.78);
icon("apple-touch-icon.svg", FULL, 180, 0, 0.68);
write(
  "echo-logo.tsx",
  `const FRONT = "var(--primary)";
const ECHO_1 = "color-mix(in oklab, var(--primary) 40%, var(--background))";
const ECHO_2 = "color-mix(in oklab, var(--primary) 16%, var(--background))";

${component("EchoLogo", "echo")}
${component("EchoMark", "o")}`,
);
