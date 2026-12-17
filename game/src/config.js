// Qanat Night Watch — shared constants, palette and tuning for every system.
export const GAME_TITLE = 'Qanat Night Watch: 12 nights, 24 relics, 18 feats, 3 difficulties, lure+smoke+flask gadgets, ghost unseen';
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_H = 80;
export const TILE = 40;
export const COLS = 32;
export const ROWS = 16;

export const PALETTE = {
  night: '#10182e', deep: '#0b1020', floor: '#27335a', floorAlt: '#2c3963',
  sand: '#c9a86a', sandDark: '#a8854f', adobe: '#8a5a3b', adobeTop: '#b07a4e',
  brick: '#6e4630', water: '#2e7fa8', waterLight: '#57b6d9', teal: '#2dd4bf',
  gold: '#f5c451', amber: '#ffb454', red: '#ff5a5a', green: '#7ee787',
  ink: '#eef2ff', dim: '#a9b6d8', panel: 'rgba(10,16,34,0.88)',
  coneCalm: 'rgba(245,196,81,0.20)', coneWarn: 'rgba(255,150,60,0.30)',
  coneChase: 'rgba(255,70,70,0.34)', camCone: 'rgba(120,190,255,0.18)',
};

export const TUNING = {
  playerSpeed: 168, crouchSpeed: 92, sprintSpeed: 238,
  playerRadius: 13, guardRadius: 14,
  noiseCrouch: 0, noiseWalk: 74, noiseSprint: 168,
  detectFill: 1.55, detectDecay: 0.55, chaseLoseTime: 3.2,
  stoneSpeed: 520, stoneRange: 340, startStones: 4,
  sluiceHoldSeconds: 2.4, catchRadius: 26,
};

export const GUARD_TYPES = {
  warden:  { label: 'Warden',        color: '#e8b04b', cone: 196, fov: 1.15, speed: 62,  hear: 1.0, note: 'steady patrol' },
  lantern: { label: 'Lantern-bearer',color: '#ffd97a', cone: 238, fov: 1.0,  speed: 54,  hear: 0.9, note: 'carries light' },
  captain: { label: 'Captain',       color: '#ff7a6b', cone: 224, fov: 1.35, speed: 70,  hear: 1.15,note: 'wide cone, raises alarm' },
  sentry:  { label: 'Sentry',        color: '#9fd0ff', cone: 252, fov: 0.8,  speed: 0,   hear: 1.0, note: 'sweeps one doorway' },
  runner:  { label: 'Runner',        color: '#7ee787', cone: 168, fov: 0.95, speed: 104, hear: 0.85,note: 'fast, narrow cone' },
  hound:   { label: 'Hound & handler',color:'#d8a7ff', cone: 150, fov: 1.5,  speed: 82,  hear: 1.6, note: 'smells footprints' },
};

export const STATE_LABEL = {
  patrol: 'PATROL', suspicious: '? SUSPICIOUS', chase: '! CHASE',
  search: 'SEARCHING', return: 'RETURNING', distracted: 'DISTRACTED',
};
export const STATE_COLOR = {
  patrol: '#a9b6d8', suspicious: '#ffb454', chase: '#ff5a5a',
  search: '#ffd97a', return: '#9fd0ff', distracted: '#7ee787',
};

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function lerp(a, b, t) { return a + (b - a) * t; }
export function tileCenter(tx, ty) { return { x: tx * TILE + TILE / 2, y: HUD_H + ty * TILE + TILE / 2 }; }
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}
export function rankForScore(score, par) {
  if (score >= par * 1.55) return 'S — GHOST';
  if (score >= par * 1.25) return 'A — UNSEEN';
  if (score >= par) return 'B — QUIET';
  if (score >= par * 0.7) return 'C — NOTICED';
  return 'D — LOUD';
}
