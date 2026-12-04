/**
 * Monument Valley-Inspired Orthographic Isometric 2D-to-3D Architectural Engine
 * Pure Canvas 2D painter's-algorithm projection (zero external dependencies, 60fps, WebGL-free).
 *
 * Supports:
 *  - Stage A (Freeze) -> Stage B (Tilt 0..1) -> Stage C (Extrude 0..1) -> Stage D/E (Rotate/Zoom/Discover)
 *  - Deterministic spatial height fields (boundary distance + authored beacon towers)
 *  - Hit-testing for interactive 3D beacon discovery
 *  - Original Title Sanctuary architectural scene
 */

import { FILLED } from '../solver/validator.mjs';

export function computeArchitecturalHeights(puzzle, grid, beacons = []) {
  const { width, height } = puzzle;
  const heights = new Float32Array(width * height);
  const beaconMap = new Map();
  for (const b of beacons) beaconMap.set(`${b.r},${b.c}`, b);

  // Compute Manhattan distance to nearest empty/border cell for stepped architectural silhouette
  const dist = new Int16Array(width * height).fill(0);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      if (grid[idx] !== FILLED) continue;
      let minD = Math.min(r + 1, c + 1, height - r, width - c);
      for (let nr = 0; nr < height; nr++) {
        for (let nc = 0; nc < width; nc++) {
          if (grid[nr * width + nc] !== FILLED) {
            const d = Math.abs(nr - r) + Math.abs(nc - c);
            if (d < minD) minD = d;
          }
        }
      }
      dist[idx] = minD;
    }
  }

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      if (grid[idx] !== FILLED) {
        heights[idx] = 0;
        continue;
      }
      const b = beaconMap.get(`${r},${c}`);
      if (b) {
        heights[idx] = b.elevation;
      } else {
        // Coherent stepped architecture: outer walls low (1.1..1.8), inner citadels taller (2.0..3.6)
        const wave = 0.25 * Math.sin(r * 0.7 + c * 0.4);
        heights[idx] = Math.min(4.2, 0.9 + dist[idx] * 0.75 + wave);
      }
    }
  }
  return heights;
}

export class IsoCityRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.grid = null;
    this.heights = null;
    this.beacons = [];
    this.discoveredBeacons = new Set();

    // Camera & animation state
    this.yaw = Math.PI * 0.25; // 45 deg classic isometric
    this.tilt = 1; // 0 = flat 2D, 1 = isometric 3D
    this.extrude = 1; // 0 = flat, 1 = full Z height
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.time = 0;
    this.hoveredBeaconId = null;
    this.hitPolygons = [];

    this.palette = options.palette || {
      skyTop: '#EFE8DA',
      skyBottom: '#D8E3DF',
      top: '#F4EDE0',
      left: '#6D9C98',
      right: '#2C5456',
      courtyard: '#E3DAC9',
      water: '#9EBDB9',
      beaconTop: '#F4C983',
      beaconGlow: '#D9A76A',
      ink: '#23252A',
    };

    this.resize();
  }

  setPalette(palette) {
    this.palette = { ...this.palette, ...palette };
  }

  setCityData(puzzle, grid, beacons = []) {
    this.puzzle = puzzle;
    this.width = puzzle.width;
    this.height = puzzle.height;
    this.grid = grid;
    this.beacons = beacons;
    this.heights = computeArchitecturalHeights(puzzle, grid, beacons);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width || 640));
    const h = Math.max(260, Math.floor(rect.height || 440));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  project(gx, gy, gz) {
    // Center grid around origin
    const cx = gx - this.width / 2;
    const cy = gy - this.height / 2;

    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    const rx = cx * cosY - cy * sinY;
    const ry = cx * sinY + cy * cosY;

    // Blend between flat 2D (tilt=0) and isometric orthographic (tilt=1)
    const squashY = 1 - 0.5 * this.tilt; // 1.0 -> 0.5
    const zScale = 0.86 * this.tilt;
    const maxDim = Math.max(this.width, this.height, 6);
    const baseUnit = (Math.min(this.viewW, this.viewH) * 0.56 * this.zoom) / maxDim;

    const sx = this.viewW / 2 + this.panX + rx * baseUnit;
    const sy = this.viewH * (0.5 + 0.06 * this.tilt) + this.panY + ry * baseUnit * squashY - gz * baseUnit * zScale;
    return { x: sx, y: sy, depth: ry };
  }

  drawPoly(pts, fill, stroke = null, lineWidth = 0.75) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  render(timeSec = 0) {
    this.time = timeSec;
    this.resize();
    const ctx = this.ctx;
    const { viewW, viewH, palette } = this;

    // Atmospheric Monument Valley sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, palette.skyTop);
    grad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    if (!this.grid || !this.heights) return;

    this.hitPolygons = [];
    const beaconByCell = new Map();
    for (const b of this.beacons) beaconByCell.set(`${b.r},${b.c}`, b);

    // Collect all cells and sort back-to-front by rotated depth
    const cells = [];
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    for (let r = 0; r < this.height; r++) {
      for (let c = 0; c < this.width; c++) {
        const cx = c + 0.5 - this.width / 2;
        const cy = r + 0.5 - this.height / 2;
        const depth = cx * sinY + cy * cosY;
        cells.push({ r, c, depth, idx: r * this.width + c });
      }
    }
    cells.sort((a, b) => a.depth - b.depth);

    // Draw base courtyard plinth
    const plinthDepth = 0.55 * this.extrude;
    if (this.tilt > 0.05) {
      const p00 = this.project(0, 0, 0);
      const p10 = this.project(this.width, 0, 0);
      const p11 = this.project(this.width, this.height, 0);
      const p01 = this.project(0, this.height, 0);
      const b00 = this.project(0, 0, -plinthDepth);
      const b10 = this.project(this.width, 0, -plinthDepth);
      const b11 = this.project(this.width, this.height, -plinthDepth);
      const b01 = this.project(0, this.height, -plinthDepth);

      this.drawPoly([p00, p10, p11, p01], palette.courtyard);
      // Draw front-facing plinth skirts depending on yaw
      const edges = [
        [p00, p10, b10, b00, -cosY],
        [p10, p11, b11, b10, sinY],
        [p11, p01, b01, b11, cosY],
        [p01, p00, b00, b01, -sinY],
      ];
      for (const [a, b, bb, ba, facing] of edges) {
        if (facing > 0) {
          this.drawPoly([a, b, bb, ba], facing > 0.4 ? palette.left : palette.right);
        }
      }
    }

    // Render each cell
    for (const cell of cells) {
      const { r, c, idx } = cell;
      const isFilled = this.grid[idx] === FILLED;
      const beacon = beaconByCell.get(`${r},${c}`);
      const h = isFilled ? this.heights[idx] * this.extrude : 0;

      const x0 = c + 0.04;
      const x1 = c + 0.96;
      const y0 = r + 0.04;
      const y1 = r + 0.96;

      if (!isFilled) {
        // Empty cell -> calm water / courtyard terrace
        const t00 = this.project(c, r, 0);
        const t10 = this.project(c + 1, r, 0);
        const t11 = this.project(c + 1, r + 1, 0);
        const t01 = this.project(c, r + 1, 0);
        const tileColor = this.tilt < 0.25 ? '#FAF7F0' : palette.water;
        this.drawPoly([t00, t10, t11, t01], tileColor, 'rgba(35,37,42,0.08)', 0.5);
        continue;
      }

      const topColor = beacon
        ? (this.discoveredBeacons.has(beacon.id) ? palette.beaconGlow : palette.beaconTop)
        : (this.tilt < 0.2 && this.extrude < 0.15 ? palette.ink : palette.top);
      const leftColor = beacon ? '#C88D48' : palette.left;
      const rightColor = beacon ? '#8A5A2B' : palette.right;

      const t00 = this.project(x0, y0, h);
      const t10 = this.project(x1, y0, h);
      const t11 = this.project(x1, y1, h);
      const t01 = this.project(x0, y1, h);

      if (h > 0.02 && this.tilt > 0.02) {
        const b00 = this.project(x0, y0, 0);
        const b10 = this.project(x1, y0, 0);
        const b11 = this.project(x1, y1, 0);
        const b01 = this.project(x0, y1, 0);

        const faces = [
          { pts: [t00, t10, b10, b00], facing: -cosY, shade: leftColor },
          { pts: [t10, t11, b11, b10], facing: sinY, shade: rightColor },
          { pts: [t11, t01, b01, b11], facing: cosY, shade: leftColor },
          { pts: [t01, t00, b00, b01], facing: -sinY, shade: rightColor },
        ];
        for (const f of faces) {
          if (f.facing > 0.01) {
            this.drawPoly(f.pts, f.shade, 'rgba(35,37,42,0.12)', 0.5);
          }
        }
      }

      this.drawPoly([t00, t10, t11, t01], topColor, 'rgba(35,37,42,0.14)', 0.6);

      // Beacon floating geometric diamond + elevation halo
      if (beacon && this.extrude > 0.4) {
        const floatZ = h + 0.85 + 0.16 * Math.sin(this.time * 2.4 + beacon.elevation);
        const tipTop = this.project(c + 0.5, r + 0.5, floatZ + 0.55);
        const tipMid = this.project(c + 0.5, r + 0.5, floatZ);
        const tipBot = this.project(c + 0.5, r + 0.5, floatZ - 0.55);
        const dLeft = { x: tipMid.x - 9 * this.zoom, y: tipMid.y };
        const dRight = { x: tipMid.x + 9 * this.zoom, y: tipMid.y };

        const isHovered = this.hoveredBeaconId === beacon.id;
        const isFound = this.discoveredBeacons.has(beacon.id);
        this.drawPoly(
          [tipTop, dRight, tipBot, dLeft],
          isFound ? '#F6E3BA' : (isHovered ? '#FFFFFF' : palette.beaconTop),
          palette.ink,
          1.1
        );

        // Elevation numeral badge above beacon when discovered or hovered
        if (isFound || isHovered) {
          ctx.save();
          ctx.font = '600 12px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = palette.ink;
          ctx.fillText(String(beacon.elevation), tipTop.x, tipTop.y - 7);
          ctx.restore();
        }

        // Register clickable hit region covering tower top + floating diamond
        this.hitPolygons.push({
          beacon,
          cx: tipMid.x,
          cy: (tipMid.y + t11.y) / 2,
          radius: Math.max(36, 42 * this.zoom),
        });
      }
    }
  }

  hitTestBeacon(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let closest = null;
    let bestD = Infinity;
    for (const item of this.hitPolygons) {
      const dx = x - item.cx;
      const dy = y - item.cy;
      const d = Math.hypot(dx, dy);
      if (d <= item.radius && d < bestD) {
        bestD = d;
        closest = item.beacon;
      }
    }
    return closest;
  }
}

/**
 * Renders the original Monument Valley-inspired Title Sanctuary illustration onto a canvas.
 */
export function renderMenuSanctuary(canvas, timeSec = 0) {
  const ctx = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
  const h = Math.max(320, Math.floor(rect.height || window.innerHeight));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Warm ivory -> dusty coral -> muted sage horizon
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#F6F0E4');
  sky.addColorStop(0.55, '#EED9CC');
  sky.addColorStop(1, '#DCE5DE');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural sun disk
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.28, Math.min(w, h) * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(212, 115, 94, 0.16)';
  ctx.fill();

  const unit = Math.min(w, h) * 0.055;
  const cx = w * 0.5;
  const cy = h * 0.62;

  const iso = (x, y, z) => ({
    x: cx + (x - y) * unit * 0.866,
    y: cy + (x + y) * unit * 0.5 - z * unit,
  });

  const drawBox = (x, y, z, dx, dy, dz, topC, leftC, rightC) => {
    const t00 = iso(x, y, z + dz);
    const t10 = iso(x + dx, y, z + dz);
    const t11 = iso(x + dx, y + dy, z + dz);
    const t01 = iso(x, y + dy, z + dz);
    const b10 = iso(x + dx, y, z);
    const b11 = iso(x + dx, y + dy, z);
    const b01 = iso(x, y + dy, z);

    const poly = (pts, fill) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    poly([t10, t11, b11, b10], rightC);
    poly([t01, t11, b11, b01], leftC);
    poly([t00, t10, t11, t01], topC);
  };

  // Water reflection terrace
  drawBox(-4, -4, -0.4, 8, 8, 0.4, '#C5D4CC', '#9FB5AA', '#7D9B84');
  // Stepped courtyard
  drawBox(-2.5, -2.5, 0, 5, 5, 0.5, '#F2E7D8', '#D8C7B4', '#B9A48F');
  // Twin flanking towers
  drawBox(-2.2, -1.8, 0.5, 1.2, 1.2, 3.2, '#FAF4EB', '#D4735E', '#A85240');
  drawBox(1.0, -1.8, 0.5, 1.2, 1.2, 2.4, '#FAF4EB', '#7D9B84', '#58745F');
  // Central lintel bridge
  drawBox(-2.2, -1.8, 3.7, 4.4, 1.2, 0.65, '#FAF4EB', '#E0B89E', '#BD8A70');
  // Stepped front stair blocks
  drawBox(-0.6, 0.4, 0.5, 1.2, 1.8, 0.45, '#FAF4EB', '#DFCEBC', '#BFA995');
  drawBox(-0.6, -0.4, 0.95, 1.2, 1.2, 0.45, '#FAF4EB', '#DFCEBC', '#BFA995');

  // Floating geometric diamond beacon above the arch
  const bob = Math.sin(timeSec * 1.5) * 0.18;
  const topP = iso(0, -1.2, 5.6 + bob);
  const botP = iso(0, -1.2, 4.7 + bob);
  const midP = iso(0, -1.2, 5.15 + bob);
  ctx.beginPath();
  ctx.moveTo(topP.x, topP.y);
  ctx.lineTo(midP.x + unit * 0.38, midP.y);
  ctx.lineTo(botP.x, botP.y);
  ctx.lineTo(midP.x - unit * 0.38, midP.y);
  ctx.closePath();
  ctx.fillStyle = '#F3C77C';
  ctx.fill();
  ctx.strokeStyle = '#23252A';
  ctx.lineWidth = 1;
  ctx.stroke();
}
