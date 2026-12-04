import { encodeQR } from './qr.mjs';
import { FILLED } from '../solver/validator.mjs';

/**
 * Generates an Architectural Postcard PNG (720x480) without spoiling the 2D answer grid.
 * Uses an abstract extruded skyline silhouette derived from column fill totals.
 */
export function renderArchitecturalPostcard(canvas, meta) {
  const {
    title = 'Daily Grid',
    dateKey = '',
    tier = 'Curious',
    elapsedSec = 0,
    hintsUsed = 0,
    puzzle,
    grid,
    shareUrl = 'https://bic1210.github.io/nonogram-makefun-submission/',
  } = meta;

  const w = 720;
  const h = 480;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Monument Valley sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#F6F0E4');
  sky.addColorStop(0.65, '#EED9CC');
  sky.addColorStop(1, '#DCE5DE');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural border
  ctx.strokeStyle = '#23252A';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Abstract skyline silhouette from column counts (non-spoiler)
  if (puzzle && grid) {
    const cols = puzzle.width;
    const barW = Math.floor(420 / cols);
    const startX = 48;
    const baseY = 390;
    for (let c = 0; c < cols; c++) {
      let count = 0;
      for (let r = 0; r < puzzle.height; r++) {
        if (grid[r * cols + c] === FILLED) count++;
      }
      const towerH = 28 + Math.round((count / puzzle.height) * 180);
      const x = startX + c * barW;
      // Front face
      ctx.fillStyle = c % 2 === 0 ? '#6D9C98' : '#D4735E';
      ctx.fillRect(x, baseY - towerH, barW - 4, towerH);
      // Light roof cap
      ctx.fillStyle = '#FAF5EC';
      ctx.fillRect(x, baseY - towerH - 6, barW - 4, 6);
    }
    // Courtyard baseline
    ctx.fillStyle = '#23252A';
    ctx.fillRect(42, baseY, 432, 3);
  }

  // Typography
  ctx.fillStyle = '#23252A';
  ctx.font = '600 13px ui-monospace, monospace';
  ctx.fillText('INK & GRID · ARCHITECTURAL POSTCARD', 46, 56);

  ctx.font = '500 32px Georgia, serif';
  ctx.fillText(title, 46, 100);

  ctx.fillStyle = '#6B6660';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Every Grid Hides a World.', 46, 128);

  const m = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const s = String(elapsedSec % 60).padStart(2, '0');
  ctx.fillStyle = '#23252A';
  ctx.font = '600 14px ui-monospace, monospace';
  ctx.fillText(`DATE: ${dateKey || 'ARCHIVE'}`, 510, 60);
  ctx.fillText(`TIER: ${tier.toUpperCase()}`, 510, 84);
  ctx.fillText(`TIME: ${m}:${s}`, 510, 108);
  ctx.fillText(`HINTS: ${hintsUsed}`, 510, 132);

  // Embedded scannable QR code on bottom-right
  try {
    const qr = encodeQR(shareUrl.slice(0, 96));
    const scale = 3;
    const total = (qr.size + 4) * scale;
    const qx = w - total - 42;
    const qy = h - total - 42;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qx, qy, total, total);
    ctx.fillStyle = '#000000';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c] === 1) {
          ctx.fillRect(qx + (c + 2) * scale, qy + (r + 2) * scale, scale, scale);
        }
      }
    }
  } catch {
    // Skip QR if URL exceeds limit
  }
}
