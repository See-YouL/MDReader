/**
 * Zero-dependency animated GIF89a & PNG demo asset generator for MDReader v1.1.0.
 * Produces crisp, lightweight looping UI demo GIFs and the WCAG Dark/Light hero PNG
 * in both `Assets/demos/` (README) and `Project/src/assets/demos/` (offline Release Notes).
 *
 * Replace any generated GIF with a real screen recording of the same filename anytime.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const outRepoDemos = path.join(repoRoot, "Assets", "demos");
const outSrcDemos = path.join(repoRoot, "Project", "src", "assets", "demos");

fs.mkdirSync(outRepoDemos, { recursive: true });
fs.mkdirSync(outSrcDemos, { recursive: true });

// 64-color curated WCAG Dark + Light + Accent palette
const PALETTE_HEX = [
  "#000000", // 0  pure black (WCAG Dark editor)
  "#0a0a0a", // 1  chrome dark
  "#141414", // 2  elevated dark
  "#1c1c1c", // 3  hover dark
  "#2b2b2b", // 4  border dark
  "#3c3c3c", // 5  strong border dark
  "#6e6e6e", // 6  dim text
  "#a6a6a6", // 7  muted text dark
  "#e0e0e0", // 8  body text dark
  "#ffffff", // 9  pure white
  "#f5f5f5", // 10 sidebar light
  "#f0f0f0", // 11 chrome light
  "#e4e4e4", // 12 hover light
  "#cccccc", // 13 border light
  "#4a4a4a", // 14 muted text light
  "#005fb8", // 15 statusbar blue
  "#4da6ff", // 16 focus blue dark
  "#38e4ff", // 17 heading cyan
  "#50fa7b", // 18 vivid green (string/code/added)
  "#ff6e91", // 19 vivid rose (keyword/marker)
  "#ffd866", // 20 vivid gold (bold/modified)
  "#d8a6ff", // 21 vivid lavender
  "#ffb86c", // 22 vivid orange
  "#8be9fd", // 23 vivid aqua
  "#ff6b6b", // 24 vivid red (deleted)
  "#163b66", // 25 selection dark
  "#cce4ff", // 26 selection light
  "#005a9e", // 27 accent light
  "#004578", // 28 deep blue light
  "#006428", // 29 deep green light
  "#b5003e", // 30 deep crimson light
  "#8f3f00", // 31 deep amber light
  "#122a1b", // 32 diff added bg dark
  "#2e1417", // 33 diff deleted bg dark
  "#2a2614", // 34 rainbow indent 0
  "#14291b", // 35 rainbow indent 1
  "#23192e", // 36 rainbow indent 2
  "#14262e", // 37 rainbow indent 3
  "#0f5132", // 38 pill green bg
  "#3d1f47", // 39 pill purple bg
  "#1b365d", // 40 pill blue bg
  "#4a2c14", // 41 pill amber bg
  "#007acc", // 42 vscode blue
  "#1e1e1e", // 43 vscode bg
  "#252526", // 44 vscode sidebar
  "#2ea043", // 45 green badge
  "#d29922", // 46 yellow badge
  "#f85149", // 47 red badge
];
while (PALETTE_HEX.length < 64) PALETTE_HEX.push("#000000");

const PALETTE_RGB = PALETTE_HEX.map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]);

// Minimal 5x7 crisp bitmap font (ASCII uppercase, digits, symbols)
const FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "#": ["01010", "11111", "01010", "01010", "11111", "01010", "00000"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

class Canvas {
  constructor(width, height, bg = 0) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height);
    this.pixels.fill(bg);
  }
  set(x, y, c) {
    const ix = x | 0;
    const iy = y | 0;
    if (ix >= 0 && iy >= 0 && ix < this.width && iy < this.height) {
      this.pixels[iy * this.width + ix] = c;
    }
  }
  rect(x, y, w, h, c) {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.width, (x + w) | 0);
    const y1 = Math.min(this.height, (y + h) | 0);
    for (let yy = y0; yy < y1; yy += 1) {
      this.pixels.fill(c, yy * this.width + x0, yy * this.width + x1);
    }
  }
  strokeRect(x, y, w, h, c) {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
  }
  pill(x, y, w, h, fill, border) {
    this.rect(x + 1, y, w - 2, h, fill);
    this.rect(x, y + 1, w, h - 2, fill);
    if (border !== undefined) {
      this.rect(x + 1, y, w - 2, 1, border);
      this.rect(x + 1, y + h - 1, w - 2, 1, border);
      this.rect(x, y + 1, 1, h - 2, border);
      this.rect(x + w - 1, y + 1, 1, h - 2, border);
    }
  }
  text(str, x, y, c, scale = 1) {
    const upper = str.toUpperCase();
    let cx = x | 0;
    for (const ch of upper) {
      const glyph = FONT_5X7[ch] ?? FONT_5X7[" "];
      for (let row = 0; row < 7; row += 1) {
        for (let col = 0; col < 5; col += 1) {
          if (glyph[row][col] === "1") {
            this.rect(cx + col * scale, y + row * scale, scale, scale, c);
          }
        }
      }
      cx += 6 * scale;
    }
  }
  cursor(x, y) {
    for (let i = 0; i < 12; i += 1) {
      this.rect(x, y + i, Math.max(1, 12 - i), 1, 9);
      this.set(x, y + i, 0);
      this.set(x + Math.max(1, 12 - i), y + i, 0);
    }
  }
}

// GIF89a LZW encoder (minCodeSize = 6 for 64-color global palette)
function encodeLzw(indices, minCodeSize = 6) {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  let dict = new Map();

  const bytes = [];
  let bitBuf = 0;
  let bitCount = 0;

  const emit = (code) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  const reset = () => {
    dict = new Map();
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };

  emit(clearCode);
  let prefix = indices[0];

  for (let i = 1; i < indices.length; i += 1) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
    } else {
      emit(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode);
        nextCode += 1;
        if (nextCode > (1 << codeSize) && codeSize < 12) {
          codeSize += 1;
        }
      } else {
        emit(clearCode);
        reset();
      }
      prefix = k;
    }
  }
  emit(prefix);
  emit(endCode);
  if (bitCount > 0) bytes.push(bitBuf & 0xff);

  // Pack into GIF sub-blocks (max 255 bytes each)
  const out = [minCodeSize];
  for (let i = 0; i < bytes.length; i += 255) {
    const slice = bytes.slice(i, i + 255);
    out.push(slice.length, ...slice);
  }
  out.push(0);
  return Buffer.from(out);
}

function encodeGif(width, height, frames) {
  const chunks = [];
  // Header + Logical Screen Descriptor (64-color global table: size = 5 => 2^(5+1)=64)
  const header = Buffer.alloc(13);
  header.write("GIF89a", 0, "ascii");
  header.writeUInt16LE(width, 6);
  header.writeUInt16LE(height, 8);
  header[10] = 0b10000101; // Global color table flag + 64 colors
  header[11] = 0;
  header[12] = 0;
  chunks.push(header);

  // Global Color Table (64 * 3 bytes)
  const gct = Buffer.alloc(64 * 3);
  for (let i = 0; i < 64; i += 1) {
    gct[i * 3] = PALETTE_RGB[i][0];
    gct[i * 3 + 1] = PALETTE_RGB[i][1];
    gct[i * 3 + 2] = PALETTE_RGB[i][2];
  }
  chunks.push(gct);

  // NETSCAPE2.0 infinite loop application extension
  chunks.push(
    Buffer.from([
      0x21, 0xff, 0x0b,
      0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
      0x03, 0x01, 0x00, 0x00, 0x00,
    ])
  );

  for (const frame of frames) {
    const gce = Buffer.alloc(8);
    gce[0] = 0x21;
    gce[1] = 0xf9;
    gce[2] = 0x04;
    gce[3] = 0x00;
    gce.writeUInt16LE(frame.delayCs ?? 80, 4);
    gce[6] = 0;
    gce[7] = 0;
    chunks.push(gce);

    const img = Buffer.alloc(10);
    img[0] = 0x2c;
    img.writeUInt16LE(0, 1);
    img.writeUInt16LE(0, 3);
    img.writeUInt16LE(width, 5);
    img.writeUInt16LE(height, 7);
    img[9] = 0;
    chunks.push(img);

    chunks.push(encodeLzw(frame.canvas.pixels, 6));
  }

  chunks.push(Buffer.from([0x3b]));
  return Buffer.concat(chunks);
}

// CRC32 + minimal PNG encoder for the static hero banner
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePng(canvas) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(canvas.width, 0);
  ihdr.writeUInt32BE(canvas.height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const raw = Buffer.alloc((canvas.width * 3 + 1) * canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    const rowOff = y * (canvas.width * 3 + 1);
    raw[rowOff] = 0;
    for (let x = 0; x < canvas.width; x += 1) {
      const rgb = PALETTE_RGB[canvas.pixels[y * canvas.width + x]];
      raw[rowOff + 1 + x * 3] = rgb[0];
      raw[rowOff + 2 + x * 3] = rgb[1];
      raw[rowOff + 3 + x * 3] = rgb[2];
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function drawShell(c, { dark = true, title = "MDREADER", statusGit = "MAIN", statusTheme = "WCAG DARK" } = {}) {
  const bg = dark ? 0 : 9;
  const chrome = dark ? 1 : 11;
  const side = dark ? 1 : 10;
  const border = dark ? 4 : 13;
  const fg = dark ? 9 : 0;
  const muted = dark ? 7 : 14;
  const sbBg = dark ? 15 : 27;

  c.rect(0, 0, c.width, c.height, bg);
  // Titlebar
  c.rect(0, 0, c.width, 28, chrome);
  c.rect(0, 27, c.width, 1, border);
  c.pill(10, 7, 16, 14, 16);
  c.text("M", 15, 11, 9, 1);
  c.text("FILE", 34, 11, fg, 1);
  c.pill(Math.floor(c.width / 2 - 90), 5, 180, 18, dark ? 2 : 9, border);
  c.text(title, Math.floor(c.width / 2 - title.length * 3), 11, muted, 1);

  // Activity bar (only Explorer + Git icons!)
  c.rect(0, 28, 34, c.height - 48, chrome);
  c.rect(33, 28, 1, c.height - 48, border);
  c.rect(0, 38, 2, 20, 16);
  c.strokeRect(10, 41, 14, 14, fg);
  c.strokeRect(10, 68, 14, 14, muted);
  // Settings gear bottom
  c.strokeRect(11, c.height - 46, 12, 12, muted);

  // Sidebar
  c.rect(34, 28, 186, c.height - 48, side);
  c.rect(220, 28, 1, c.height - 48, border);

  // Statusbar (minimalist: left git only, right theme only)
  c.rect(0, c.height - 20, c.width, 20, sbBg);
  c.text(statusGit, 10, c.height - 13, 9, 1);
  c.text(statusTheme, c.width - statusTheme.length * 6 - 12, c.height - 13, 9, 1);
}

// 1. Cross-Project Reading Demo
function buildCrossProjectGif() {
  const W = 720, H = 400;
  const projects = [
    { name: "STM32-FIRMWARE", doc: "RTOS-ARCH.MD", accent: 18, pillBg: 38, heading: "STM32 DMA + RTOS NOTES" },
    { name: "HARDWARE-PCB", doc: "POWER-RAIL.MD", accent: 20, pillBg: 41, heading: "4-LAYER BUCK CONVERTER" },
    { name: "MDREADER-APP", doc: "PLAN-V1.1.MD", accent: 16, pillBg: 40, heading: "CROSS-PROJECT WORKBENCH" },
  ];
  const frames = [];
  for (let step = 0; step < 3; step += 1) {
    const c = new Canvas(W, H, 0);
    const active = projects[step];
    drawShell(c, { title: "MULTI-PROJECT WORKSPACE", statusGit: "MAIN", statusTheme: "WCAG DARK" });

    // Workspace Manager + Multi-root folders in sidebar
    c.text("WORKSPACES", 44, 38, 7, 1);
    c.pill(42, 52, 168, 18, 25, 16);
    c.text("EMBEDDED + APP (3)", 48, 58, 9, 1);
    c.rect(34, 78, 186, 1, 4);
    c.text("FOLDERS (3 PROJECTS)", 44, 86, 7, 1);
    projects.forEach((p, idx) => {
      const y = 104 + idx * 54;
      c.text("> " + p.name, 44, y, p.accent, 1);
      if (idx === step) c.rect(40, y + 14, 174, 18, 25);
      c.text("  " + p.doc, 48, y + 19, idx === step ? 9 : 7, 1);
      c.text("  README.MD", 48, y + 36, 6, 1);
    });

    // Tab bar with grouped pills
    c.rect(221, 28, W - 221, 28, 1);
    c.rect(221, 55, W - 221, 1, 4);
    let tx = 228;
    projects.forEach((p, idx) => {
      const pw = 148;
      c.pill(tx, 33, pw, 20, idx === step ? p.pillBg : 2, idx === step ? p.accent : 4);
      c.rect(tx + 5, 39, 6, 6, p.accent);
      c.text(p.doc, tx + 16, 40, idx === step ? 9 : 7, 1);
      tx += pw + 6;
    });

    // Toolbar (minimalist right: Export PDF only!)
    c.rect(221, 56, W - 221, 24, 1);
    c.rect(221, 79, W - 221, 1, 4);
    c.pill(230, 60, 40, 16, 25, 16);
    c.text("READ", 238, 65, 9, 1);
    c.text("SPLIT  SRC", 278, 65, 7, 1);
    c.pill(W - 86, 60, 76, 16, 2, 4);
    c.text("EXPORT PDF", W - 78, 65, 8, 1);

    // Document body
    c.text(active.heading, 250, 102, 17, 2);
    c.rect(250, 126, 410, 2, 4);
    c.pill(250, 140, 410, 36, 2, active.accent);
    c.rect(250, 140, 4, 36, active.accent);
    c.text("SINGLE WINDOW - ZERO HEAVY IDE OVERHEAD", 264, 154, 9, 1);

    for (let line = 0; line < 7; line += 1) {
      const ly = 196 + line * 22;
      c.rect(250, ly, 360 - (line % 3) * 55, 7, line % 2 === 0 ? 8 : 7);
    }
    c.cursor(260 + step * 154, 46);
    frames.push({ canvas: c, delayCs: 110 });
  }
  return encodeGif(W, H, frames);
}

// 2. Auto Project Grouping Demo
function buildAutoGroupingGif() {
  const W = 720, H = 400;
  const frames = [];
  for (let stage = 0; stage < 3; stage += 1) {
    const c = new Canvas(W, H, 0);
    drawShell(c, { title: "AUTO PROJECT GROUPING", statusGit: "MAIN", statusTheme: "WCAG DARK" });
    c.text("OPEN EDITORS (6)", 44, 38, 7, 1);

    // Tabbar
    c.rect(221, 28, W - 221, 28, 1);
    c.rect(221, 55, W - 221, 1, 4);

    if (stage === 0) {
      // Unsorted flat tabs
      const flat = ["APP.MD", "DMA.MD", "PCB.MD", "PLAN.MD", "IRQ.MD", "BOM.MD"];
      flat.forEach((t, i) => {
        c.pill(226 + i * 72, 33, 68, 20, i === 0 ? 0 : 2, 4);
        c.text(t, 234 + i * 72, 40, i === 0 ? 9 : 7, 1);
        c.text(t, 48, 58 + i * 20, 8, 1);
      });
      // Highlight auto-group button on right
      c.pill(W - 44, 32, 34, 20, 16, 17);
      c.text("GRP", W - 36, 39, 9, 1);
      c.cursor(W - 28, 44);
      c.text("BEFORE: MIXED TABS ACROSS 3 PROJECTS", 248, 118, 20, 2);
      c.text("CLICK ONE-CLICK AUTO GROUP TO ORGANIZE BY PROJECT ROOT", 248, 152, 8, 1);
    } else {
      // Grouped tabs!
      const grps = [
        { name: "STM32", color: 18, bg: 38, tabs: ["DMA.MD", "IRQ.MD"] },
        { name: "PCB", color: 20, bg: 41, tabs: ["PCB.MD", "BOM.MD"] },
        { name: "APP", color: 16, bg: 40, tabs: ["APP.MD", "PLAN.MD"] },
      ];
      let gx = 226;
      let sy = 58;
      grps.forEach((g, idx) => {
        const collapsed = stage === 2 && idx === 1;
        c.pill(gx, 33, 56, 20, g.bg, g.color);
        c.text(g.name + " 2", gx + 8, 40, g.color, 1);
        gx += 60;
        if (!collapsed) {
          g.tabs.forEach((t) => {
            c.pill(gx, 33, 54, 20, 0, g.color);
            c.text(t, gx + 6, 40, 9, 1);
            gx += 58;
          });
        }
        // Sidebar grouped view
        c.rect(44, sy, 6, 6, g.color);
        c.text(g.name + " (2)", 54, sy, g.color, 1);
        sy += 18;
        if (!collapsed) {
          g.tabs.forEach((t) => {
            c.text("  " + t, 54, sy, 8, 1);
            sy += 16;
          });
        }
      });
      c.text(
        stage === 1 ? "AFTER: GROUPED BY KEIL / ALTIUM / GIT RULES" : "CLICK GROUP PILL TO COLLAPSE / EXPAND",
        248,
        118,
        18,
        1
      );
      c.pill(248, 150, 420, 90, 2, 16);
      c.text("26+ BUILT-IN WORKSPACE & PROJECT RULES", 264, 168, 17, 1);
      c.text("VSCODE - GIT - KEIL MDK5 - IAR - ALTIUM - KICAD", 264, 192, 9, 1);
      c.text("OKLAB HIGH-CONTRAST DISTINCT COLOR ALLOCATOR", 264, 214, 20, 1);
    }
    frames.push({ canvas: c, delayCs: 120 });
  }
  return encodeGif(W, H, frames);
}

// 3. VS Code One-Click Config Demo
function buildVsCodeOneClickGif() {
  const W = 720, H = 400;
  const frames = [];
  for (let stage = 0; stage < 3; stage += 1) {
    const c = new Canvas(W, H, 0);
    if (stage === 0) {
      drawShell(c, { title: "SETTINGS - VS CODE INTEGRATION", statusGit: "MAIN", statusTheme: "WCAG DARK" });
      c.text("SETTINGS", 44, 42, 7, 1);
      c.pill(40, 102, 172, 22, 25, 16);
      c.text("VS CODE INTEGRATION", 48, 110, 9, 1);

      c.pill(246, 76, 434, 190, 2, 4);
      c.text("SET MDREADER AS DEFAULT .MD OPENER", 264, 96, 17, 1);
      c.text("OFFLINE 4.7 KB BRIDGE VSIX - AUTO BACKUP", 264, 118, 7, 1);
      c.pill(264, 152, 220, 30, 16, 17);
      c.text("ONE-CLICK ENABLE IN VS CODE", 282, 164, 9, 1);
      c.cursor(360, 172);
    } else if (stage === 1) {
      // Split view: VS Code clicking .md -> arrow -> MDReader
      c.rect(0, 0, W, H, 43);
      c.rect(0, 0, 340, H, 44);
      c.rect(0, 0, 340, 26, 42);
      c.text("VS CODE WORKSPACE", 14, 10, 9, 1);
      c.text("> PROJECT-REPO", 18, 44, 8, 1);
      c.rect(14, 62, 310, 24, 25);
      c.text("  ARCHITECTURE.MD   (CLICK)", 22, 70, 17, 1);
      c.cursor(120, 76);

      c.pill(360, 156, 330, 80, 1, 18);
      c.text("INSTANT HANDOFF -> MDREADER", 386, 182, 18, 1);
      c.text("SINGLE INSTANCE - ZERO LAG", 386, 206, 9, 1);
    } else {
      drawShell(c, { title: "ARCHITECTURE.MD", statusGit: "MAIN", statusTheme: "WCAG DARK" });
      c.pill(232, 33, 156, 20, 0, 16);
      c.text("ARCHITECTURE.MD", 242, 40, 9, 1);
      c.text("OPENED DIRECTLY FROM VS CODE", 252, 104, 18, 2);
      c.pill(252, 144, 416, 110, 2, 4);
      c.text("1. CLEAN READING + SPLIT EDITING", 268, 164, 9, 1);
      c.text("2. RIGHT-CLICK IN VS CODE FOR TEXT EDITOR", 268, 188, 8, 1);
      c.text("3. ONE-CLICK RESTORE DEFAULT ANYTIME", 268, 212, 20, 1);
    }
    frames.push({ canvas: c, delayCs: 125 });
  }
  return encodeGif(W, H, frames);
}

// 4. Workspace Manager + Resizable Panes + Multi-Window Demo
function buildWorkspaceManagerGif() {
  const W = 720, H = 400;
  const frames = [];
  for (let stage = 0; stage < 3; stage += 1) {
    const c = new Canvas(W, H, 0);
    drawShell(c, { title: "WORKSPACE MANAGER + MULTI-ROOT", statusGit: "MAIN", statusTheme: "WCAG DARK" });
    const splitY = stage === 0 ? 130 : stage === 1 ? 175 : 145;

    // Pane 1: Workspace Manager
    c.text("V WORKSPACES", 42, 36, 9, 1);
    c.pill(42, 52, 168, 20, 25, 16);
    c.text("HARDWARE-SUITE (3)", 48, 59, 9, 1);
    c.pill(42, 76, 168, 20, 2, 4);
    c.text("BACKEND-DOCS (2)", 48, 83, 8, 1);

    // Draggable sash
    c.rect(34, splitY, 186, 2, stage === 1 ? 16 : 4);

    // Pane 2: Multi-root folders
    c.text("V HARDWARE-SUITE", 42, splitY + 8, 17, 1);
    c.text("> STM32-MCU", 48, splitY + 26, 18, 1);
    c.text("> POWER-BOARD", 48, splitY + 44, 20, 1);
    c.text("> TEST-SPEC", 48, splitY + 62, 21, 1);

    // Pane 3: Outline
    c.rect(34, 310, 186, 1, 4);
    c.text("V OUTLINE", 42, 320, 7, 1);
    c.text("H1 OVERVIEW", 48, 338, 16, 1);
    c.text("H2 PINOUT", 56, 354, 7, 1);

    // Main canvas explaining action
    c.text("MULTI-WORKSPACE IN ONE WINDOW", 248, 84, 17, 2);
    c.pill(248, 124, 428, 70, 2, 16);
    c.text(
      stage === 0
        ? "SAVE & RENAME MULTI-PROJECT WORKSPACES"
        : stage === 1
          ? "DRAG PANE SASH TO RESIZE SIDEBAR SECTIONS"
          : "OPEN SECOND INDEPENDENT WINDOW ANYTIME",
      264,
      154,
      9,
      1
    );

    if (stage === 2) {
      // Mini second window preview
      c.pill(360, 218, 316, 142, 1, 18);
      c.rect(361, 219, 314, 20, 2);
      c.text("WINDOW 2 - BACKEND-DOCS", 374, 226, 18, 1);
      c.text("INDEPENDENT TABS + SHARED THEME", 374, 260, 9, 1);
      c.text("SYNCED LANGUAGE + PROXY PREFS", 374, 284, 7, 1);
    } else if (stage === 1) {
      c.cursor(130, splitY);
    }

    frames.push({ canvas: c, delayCs: 120 });
  }
  return encodeGif(W, H, frames);
}

// 5. Source Minimap + Rainbow Indent + Rendered Markdown Git Diff + Settings Menu
function buildEditorDiffSettingsGif() {
  const W = 720, H = 400;
  const frames = [];
  for (let stage = 0; stage < 3; stage += 1) {
    const c = new Canvas(W, H, 0);
    drawShell(c, { title: "EDITOR VISUALS & RENDERED DIFF", statusGit: "MAIN* (2)", statusTheme: "WCAG DARK" });

    if (stage === 0) {
      // Vivid Source + Indent Rainbow + Minimap
      c.text("SOURCE EDITOR", 240, 40, 17, 1);
      c.text("## HEADING LEVEL 2", 244, 72, 17, 1);
      // Rainbow indent columns + vivid tokens
      const rows = [
        { lvl: 1, txt: "- ITEM ONE **BOLD**", color: 20 },
        { lvl: 2, txt: "- NESTED `CODE()`", color: 18 },
        { lvl: 3, txt: "- DEEP LINK HTTPS://", color: 23 },
        { lvl: 4, txt: "- LEVEL 4 RAINBOW", color: 21 },
        { lvl: 2, txt: "- BACK TO LEVEL 2", color: 19 },
      ];
      rows.forEach((r, idx) => {
        const y = 104 + idx * 26;
        for (let l = 0; l < r.lvl; l += 1) {
          c.rect(244 + l * 14, y - 3, 14, 22, 34 + (l % 4));
        }
        c.text(r.txt, 248 + r.lvl * 14, y + 4, r.color, 1);
      });
      // Right Code Minimap
      c.rect(W - 68, 56, 68, H - 76, 1);
      c.rect(W - 68, 56, 1, H - 76, 4);
      for (let i = 0; i < 42; i += 1) {
        c.rect(W - 58 + (i % 4) * 4, 66 + i * 6, 30 + (i % 5) * 4, 2, i % 7 === 0 ? 17 : i % 3 === 0 ? 18 : 7);
      }
      c.strokeRect(W - 66, 68, 64, 72, 16);
      c.text("MINIMAP + RAINBOW INDENT", 244, 270, 18, 1);
    } else if (stage === 1) {
      // Git Diff: Rendered Markdown Side-by-Side
      c.rect(221, 28, W - 221, 26, 1);
      c.text("SIDE-BY-SIDE   INLINE", 350, 38, 7, 1);
      c.pill(496, 32, 86, 18, 25, 16);
      c.text("RENDERED", 514, 38, 9, 1);

      // Left rendered pane (deleted red block)
      c.rect(232, 74, 224, 18, 17);
      c.pill(232, 108, 224, 70, 33, 24);
      c.rect(232, 108, 4, 70, 24);
      c.text("OLD RENDERED SECTION", 244, 124, 9, 1);
      c.text("REMOVED PARAGRAPH", 244, 146, 24, 1);

      // Divider
      c.rect(466, 60, 1, H - 84, 4);

      // Right rendered pane (added green block)
      c.rect(476, 74, 224, 18, 17);
      c.pill(476, 108, 224, 70, 32, 18);
      c.rect(476, 108, 4, 70, 18);
      c.text("NEW RENDERED SECTION", 488, 124, 9, 1);
      c.text("ADDED RICH MARKDOWN", 488, 146, 18, 1);

      // Overview ruler right edge
      c.rect(W - 12, 60, 12, H - 84, 1);
      c.rect(W - 10, 112, 8, 26, 45);
      c.rect(W - 10, 200, 8, 16, 46);
    } else {
      // VS Code-style Gear Secondary Menu Popover
      c.pill(40, 170, 210, 196, 2, 5);
      const items = [
        "SETTINGS (ALL)  CTRL+,",
        "APPEARANCE & THEME   >",
        "LANGUAGE (ZH / EN)   >",
        "TAB GROUPING...",
        "VS CODE INTEGRATION...",
        "NETWORK & PROXY...",
        "CHECK FOR UPDATES...",
      ];
      items.forEach((item, idx) => {
        const y = 182 + idx * 25;
        if (idx === 2) c.rect(45, y - 4, 200, 20, 25);
        c.text(item, 52, y + 2, idx === 2 ? 9 : 8, 1);
      });
      // Language submenu
      c.pill(254, 222, 130, 56, 2, 5);
      c.text("V ZH-CN (DEFAULT)", 264, 236, 18, 1);
      c.text("  ENGLISH", 264, 256, 9, 1);
    }
    frames.push({ canvas: c, delayCs: 125 });
  }
  return encodeGif(W, H, frames);
}

// 6. Per-Workspace One-Click Directory Fold (v1.1.3)
// Mirrors assets/release-notes/v1.1.3.*.md scene 1: two deeply expanded workspaces,
// the first one folded from its root row (expand icon appears), then reopened one level.
function buildWorkspaceFoldGif() {
  const W = 720, H = 400;
  const frames = [];
  const sidebarX = 42;
  const rowH = 16;
  const workspaces = [
    {
      name: "FM26-ROBOT-ARM",
      color: 18,
      children: [
        { depth: 1, label: "HARDWARE", dir: true },
        { depth: 2, label: "SCHEMATICS", dir: true },
        { depth: 3, label: "POWER.KICAD_SCH", dir: false },
        { depth: 2, label: "PINOUT.MD", dir: false },
        { depth: 1, label: "FIRMWARE", dir: true },
        { depth: 2, label: "CONTROL.C", dir: false },
        { depth: 2, label: "BOARD_CONFIG.H", dir: false },
        { depth: 1, label: "README.MD", dir: false },
      ],
    },
    {
      name: "BACKEND-DOCS",
      color: 21,
      children: [
        { depth: 1, label: "GUIDE", dir: true },
        { depth: 2, label: "API-REFERENCE.MD", dir: false },
        { depth: 1, label: "ARCHIVE", dir: true },
        { depth: 2, label: "OLD-RFC.MD", dir: false },
      ],
    },
  ];

  for (let stage = 0; stage < 4; stage += 1) {
    const c = new Canvas(W, H, 0);
    drawShell(c, {
      title: "PER-WORKSPACE FOLD (2 ROOTS)",
      statusGit: "MAIN",
      statusTheme: "WCAG DARK",
    });

    // Explorer panel header with the unchanged global "Collapse all" toolbar button
    c.text("WORKSPACES (2)", sidebarX, 38, 7, 1);
    c.pill(196, 32, 20, 14, 2, 4);
    c.rect(201, 35, 11, 1, 3);
    c.rect(201, 38, 11, 1, 3);
    c.rect(201, 41, 11, 1, 3);
    c.rect(206, 34, 1, 2, 3);
    c.rect(206, 42, 1, 2, 3);
    c.rect(34, 50, 186, 1, 4);

    let y = 58;
    let firstRootY = 0;
    workspaces.forEach((ws, index) => {
      const folded = index === 0 && (stage === 1 || stage === 2);
      const hovered =
        (index === 0 && stage === 0) || (index === 1 && stage === 3);
      firstRootY = index === 0 ? y : firstRootY;

      if (hovered) {
        c.rect(34, y - 3, 186, rowH, 3);
      } else if (index === 1) {
        c.rect(34, y - 3, 186, rowH, 25);
      }

      // Chevron + folder glyph + root name
      c.rect(sidebarX, y + 2, 4, 1, 7);
      c.rect(sidebarX, y + 2, 1, 4, 7);
      c.strokeRect(sidebarX + 8, y + 1, 8, 7, index === 0 ? ws.color : 7);
      c.text(ws.name, sidebarX + 20, y, index === 0 ? 9 : 8, 1);

      // Per-workspace fold button (row right edge)
      const btnX = 194;
      const exposed = hovered || folded;
      if (exposed) {
        c.rect(btnX, y - 2, 15, 13, 3);
        c.strokeRect(btnX, y - 2, 15, 13, 16);
        c.rect(btnX + 3, y + 1, 9, 1, 9);
        c.rect(btnX + 3, y + 3, 9, 1, 9);
        c.rect(btnX + 3, y + 5, 9, 1, 9);
        // Folded rows show the "expand" arrows instead of the "collapse" ones
        c.rect(btnX + 6, y - 1, 1, 2, 9);
        c.rect(btnX + 8, y - 1, 1, 2, 9);
        if (folded) {
          c.rect(btnX + 6, y + 8, 1, 2, 9);
          c.rect(btnX + 8, y + 8, 1, 2, 9);
        } else {
          c.rect(btnX + 6, y + 7, 1, 2, 9);
          c.rect(btnX + 8, y + 7, 1, 2, 9);
        }
      }
      y += rowH;

      if (!folded) {
        ws.children.forEach((child) => {
          const cx = sidebarX + 10 + child.depth * 12;
          if (child.dir) {
            c.rect(cx, y + 2, 4, 1, 7);
            c.rect(cx, y + 2, 1, 4, 7);
            c.rect(cx + 8, y + 1, 8, 7, index === 0 ? ws.color : 7);
          } else {
            c.rect(cx + 8, y + 1, 7, 8, 7);
          }
          c.text(child.label, cx + 19, y, child.dir ? 8 : 7, 1);
          y += rowH;
        });
      } else {
        c.text(
          stage === 1 ? "FOLDED - 1 CLICK" : "FOLDED - SIBLING INTACT",
          sidebarX + 30,
          y,
          7,
          1
        );
        y += rowH;
      }
      y += 2;
    });

    // Cursor over the first root row fold button on stages 0-1
    if (stage <= 1) c.cursor(200, firstRootY + 1);
    if (stage === 2) c.cursor(180, 300);

    // Main canvas explaining the active stage
    c.text("MULTI-WORKSPACE EXPLORER", 248, 84, 17, 2);
    const captions = [
      ["TWO WORKSPACES DEEPLY EXPANDED", "CLICK THE ROOT-ROW FOLD BUTTON"],
      ["ONLY WORKSPACE 1 COLLAPSED", "WORKSPACE 2 KEEPS ITS FULL TREE"],
      ["SIBLING, TABS AND OUTLINE INTACT", "TOOLTIP: COLLAPSE THIS WORKSPACE"],
      ["CLICK AGAIN TO REOPEN ONE LEVEL", "DEEPER FOLDERS STAY CLOSED"],
    ][stage];
    c.pill(248, 124, 428, 66, 2, 16);
    c.text(captions[0], 264, 142, 9, 1);
    c.text(captions[1], 264, 164, stage === 1 ? 18 : 7, 1);

    // Hover tooltip preview for the per-workspace button
    if (stage !== 0) {
      c.pill(60, 214, 152, 18, 2, 5);
      c.text(
        stage === 3 ? "EXPAND THIS WORKSPACE" : "COLLAPSE THIS WORKSPACE",
        68,
        220,
        8,
        1
      );
    }

    // Opened documents / outline stay untouched in every stage
    c.rect(34, 262, 186, 1, 4);
    c.text("V OPEN DOCUMENTS (2)", 42, 270, 7, 1);
    c.text("> PINOUT.MD", 48, 288, 9, 1);
    c.text("> API-REFERENCE.MD", 48, 306, 7, 1);
    c.rect(34, 330, 186, 1, 4);
    c.text("V OUTLINE", 42, 338, 7, 1);
    c.text("H1 OVERVIEW  H2 PINOUT", 48, 354, 7, 1);

    frames.push({ canvas: c, delayCs: stage === 0 ? 140 : 130 });
  }
  return encodeGif(W, H, frames);
}

// 7. Hero Banner PNG (WCAG Dark left | WCAG Light right split comparison)
function buildHeroPng() {
  const W = 960, H = 440;
  const c = new Canvas(W, H, 0);

  // Left half: WCAG Dark (#000000)
  drawShell(c, { dark: true, title: "MDREADER V1.1.0 - WCAG DARK", statusGit: "MAIN", statusTheme: "WCAG DARK" });
  c.text("CROSS-PROJECT MARKDOWN", 244, 78, 17, 2);
  c.pill(244, 114, 216, 26, 38, 18);
  c.text("MULTI-WORKSPACE", 264, 124, 18, 1);
  c.pill(244, 152, 216, 26, 40, 16);
  c.text("AUTO TAB GROUPING", 264, 162, 16, 1);
  c.pill(244, 190, 216, 26, 41, 20);
  c.text("VS CODE ONE-CLICK", 264, 200, 20, 1);
  c.text("WCAG AAA DARK THEME", 244, 246, 9, 1);
  c.text("PURE BLACK #000000", 244, 268, 7, 1);

  // Right half overlay: WCAG Light (#ffffff)
  const mid = 480;
  c.rect(mid, 0, W - mid, H, 9);
  c.rect(mid, 0, W - mid, 28, 11);
  c.rect(mid, 27, W - mid, 1, 13);
  c.text("MDREADER V1.1.0 - WCAG LIGHT", mid + 140, 11, 0, 1);
  c.rect(mid, H - 20, W - mid, 20, 27);
  c.text("THEME: WCAG LIGHT (SYSTEM)", W - 180, H - 13, 9, 1);

  // Center split divider
  c.rect(mid - 1, 0, 3, H, 16);

  // Right Light content preview
  c.text("PURE LOCAL WORKBENCH", mid + 30, 78, 28, 2);
  c.pill(mid + 30, 114, 410, 56, 10, 27);
  c.rect(mid + 30, 114, 4, 56, 27);
  c.text("ONE WINDOW FOR ALL YOUR PROJECTS", mid + 46, 132, 0, 1);
  c.text("RENDERED DIFF - MINIMAP - RAINBOW INDENT", mid + 46, 150, 14, 1);

  // Mini rendered table in light mode
  c.strokeRect(mid + 30, 190, 410, 110, 13);
  c.rect(mid + 31, 191, 408, 24, 10);
  c.text("FEATURE               STATUS    OFFLINE", mid + 44, 200, 0, 1);
  c.text("MULTI-WORKSPACE       READY     100%", mid + 44, 230, 29, 1);
  c.text("AUTO PROJECT GROUPS   READY     100%", mid + 44, 254, 28, 1);
  c.text("VS CODE INTEGRATION   READY     100%", mid + 44, 278, 30, 1);

  c.text("WCAG AAA LIGHT THEME - #FFFFFF / #000000", mid + 30, 330, 14, 1);

  return encodePng(c);
}

const outputs = [
  ["01-cross-project-reading.gif", buildCrossProjectGif()],
  ["02-auto-project-grouping.gif", buildAutoGroupingGif()],
  ["03-vscode-one-click.gif", buildVsCodeOneClickGif()],
  ["04-workspace-manager-resize.gif", buildWorkspaceManagerGif()],
  ["05-editor-diff-and-settings.gif", buildEditorDiffSettingsGif()],
  ["06-workspace-fold.gif", buildWorkspaceFoldGif()],
  ["hero-workbench-dark-light.png", buildHeroPng()],
];

for (const [name, buf] of outputs) {
  fs.writeFileSync(path.join(outRepoDemos, name), buf);
  fs.writeFileSync(path.join(outSrcDemos, name), buf);
  console.log(`Generated ${name} (${(buf.length / 1024).toFixed(1)} KB)`);
}
