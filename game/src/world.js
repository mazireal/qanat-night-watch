// Tile world: parsing a level map, collision, line-of-sight and light sampling.
import { TILE, HUD_H, COLS, ROWS, tileCenter, dist } from './config.js';

export function parseLevel(level) {
  const walls = new Set(), crates = new Set(), reeds = new Set(), water = new Set();
  const seals = [], lanterns = [], stonePiles = [], gates = [];
  let start = tileCenter(1, 1), exit = tileCenter(30, 14), sluice = null, disguise = null;
  const key = (x, y) => x + ',' + y;
  level.map.forEach((rawRow, ty) => {
    let row = rawRow;
    if (row.length > COLS) {
      // Drop a spare floor tile mid-row, never the exit or the border wall.
      const cut = row.indexOf('.', 18);
      row = row.slice(0, cut) + row.slice(cut + 1);
    }
    if (row.length < COLS) row = row.slice(0, -1) + '.'.repeat(COLS - row.length) + '#';
    [...row].forEach((ch, tx) => {
      const c = tileCenter(tx, ty);
      if (ch === '#') walls.add(key(tx, ty));
      else if (ch === 'C') crates.add(key(tx, ty));
      else if (ch === 'B') reeds.add(key(tx, ty));
      else if (ch === '~') water.add(key(tx, ty));
      else if (ch === 'P') start = c;
      else if (ch === 'X') exit = { ...c, tx, ty };
      else if (ch === '*') seals.push({ ...c, tx, ty, taken: false, spin: tx * 0.7 + ty });
      else if (ch === 'W') sluice = { ...c, tx, ty, turned: false, progress: 0 };
      else if (ch === 'D') disguise = { ...c, tx, ty, taken: false };
      else if (ch === 's') stonePiles.push({ ...c, tx, ty, taken: false });
      else if (ch === 'l') lanterns.push({ ...c, tx, ty, lit: true, flicker: tx * 1.3 + ty * 2.1 });
      else if (ch === 'G') gates.push({ ...c, tx, ty, open: false, progress: 0, tick: 0 });
    });
  });
  return { walls, crates, reeds, water, seals, lanterns, stonePiles, gates, start, exit, sluice, disguise };
}

export function tileAt(x, y) {
  return { tx: Math.floor(x / TILE), ty: Math.floor((y - HUD_H) / TILE) };
}
export function isSolid(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
  const k = tx + ',' + ty;
  if (world.walls.has(k) || world.crates.has(k)) return true;
  return (world.gates || []).some(g => !g.open && g.tx === tx && g.ty === ty);
}
export function nearestGate(world, x, y, range) {
  let best = null, bestD = range;
  for (const g of world.gates || []) {
    if (g.open) continue;
    const d = dist(x, y, g.x, g.y);
    if (d < bestD) { best = g; bestD = d; }
  }
  return best;
}
export function isWallOnly(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
  return world.walls.has(tx + ',' + ty);
}
export function collides(world, x, y, r) {
  const corners = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r],
    [x, y - r], [x, y + r], [x - r, y], [x + r, y]];
  return corners.some(([cx, cy]) => {
    const t = tileAt(cx, cy);
    return isSolid(world, t.tx, t.ty);
  });
}
export function moveWithCollision(world, body, dx, dy) {
  if (!collides(world, body.x + dx, body.y, body.r)) body.x += dx;
  if (!collides(world, body.x, body.y + dy, body.r)) body.y += dy;
}
// Guards path around crates but a thrown stone / a chase may cut corners: walls block sight,
// crates block sight only for a crouched player (low cover), reeds hide a still crouch.
export function hasLineOfSight(world, ax, ay, bx, by, lowCoverBlocks) {
  const steps = Math.max(2, Math.ceil(dist(ax, ay, bx, by) / 9));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const { tx, ty } = tileAt(ax + (bx - ax) * t, ay + (by - ay) * t);
    if (world.walls.has(tx + ',' + ty)) return false;
    if ((world.gates || []).some(g => !g.open && g.tx === tx && g.ty === ty)) return false;
    if (lowCoverBlocks && world.crates.has(tx + ',' + ty)) return false;
  }
  return true;
}
export function lightAt(world, x, y, guards) {
  let light = 0.22; // moonlight baseline: shadow is safer, never fully safe
  for (const l of world.lanterns) {
    if (!l.lit) continue;
    const d = dist(x, y, l.x, l.y);
    if (d < 150) light = Math.max(light, 1 - d / 170);
  }
  for (const g of guards || []) {
    if (g.type !== 'lantern') continue;
    const d = dist(x, y, g.x, g.y);
    if (d < 130) light = Math.max(light, 0.95 - d / 160);
  }
  return Math.min(1, light);
}
export function terrainAt(world, x, y) {
  const { tx, ty } = tileAt(x, y);
  const k = tx + ',' + ty;
  if (world.reeds.has(k)) return 'reeds';
  if (world.water.has(k)) return 'water';
  return 'stone';
}
// Crouched against a crate counts as hidden even in moonlight.
export function besideCover(world, x, y) {
  const { tx, ty } = tileAt(x, y);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (world.crates.has((tx + dx) + ',' + (ty + dy))) return true;
  }
  return false;
}
export function nearestLantern(world, x, y, range) {
  let best = null, bestD = range;
  for (const l of world.lanterns) {
    if (!l.lit) continue;
    const d = dist(x, y, l.x, l.y);
    if (d < bestD) { best = l; bestD = d; }
  }
  return best;
}
