// Gadgets, difficulty, relics and feats — the keeper's toolkit (v3).
// Three thrown/placed tools that stack with stones, disguise and shadow:
// a wind-up noise lure, a smoke bomb that blinds cones, and a water flask
// that douses lanterns from range. Plus 3 difficulties, 24 relics, 18 feats.
import { tileCenter, dist, clamp, PALETTE } from './config.js';
import { hearNoise } from './guards.js';

export const DIFFICULTIES = [
  { id: 'quiet', name: 'QUIET', detectMul: 0.72, speedMul: 0.9, livesDelta: 1,
    scoreMul: 0.85, note: 'slower detection, +1 chance, score ×0.85' },
  { id: 'watchful', name: 'WATCHFUL', detectMul: 1.0, speedMul: 1.0, livesDelta: 0,
    scoreMul: 1.0, note: 'the intended watch, score ×1.0' },
  { id: 'dawn', name: 'DAWN PATROL', detectMul: 1.32, speedMul: 1.16, livesDelta: -1,
    scoreMul: 1.4, note: 'fast cones, −1 chance, score ×1.4' },
];

// Two optional relics hide in every night (24 total): worth +400 each,
// never required — greed is a stealth decision.
export const RELIC_SPOTS = [
  [[3, 5], [28, 12]], [[3, 12], [28, 5]], [[3, 5], [29, 12]], [[3, 12], [28, 5]],
  [[3, 5], [28, 12]], [[3, 12], [28, 5]], [[3, 12], [28, 5]], [[3, 5], [28, 12]],
  [[3, 12], [28, 5]], [[3, 6], [28, 12]], [[3, 5], [28, 12]], [[3, 12], [28, 5]],
];
export const RELIC_NAMES = ['turquoise bead', 'copper astrolabe', 'saffron vial',
  'mirror shard', 'prayer wheel', 'ivory comb', 'lapis ring', 'brass key blank',
  'silk map scrap', 'amber seal', 'silver thimble', 'glass evil-eye'];

export function makeRelics(levelIndex) {
  return (RELIC_SPOTS[levelIndex] || []).map(([tx, ty], i) => {
    const c = tileCenter(tx, ty);
    return { x: c.x, y: c.y, taken: false, spin: i * 2.4 + levelIndex,
      name: RELIC_NAMES[(levelIndex * 2 + i) % RELIC_NAMES.length] };
  });
}

export function drawRelic(ctx, relic, time) {
  if (relic.taken) return;
  const bob = Math.sin(time * 2.8 + relic.spin) * 3;
  const glow = ctx.createRadialGradient(relic.x, relic.y + bob, 2, relic.x, relic.y + bob, 34);
  glow.addColorStop(0, 'rgba(45,212,191,0.55)'); glow.addColorStop(1, 'rgba(45,212,191,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(relic.x, relic.y + bob, 34, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(relic.x, relic.y + bob); ctx.rotate(Math.sin(time * 2 + relic.spin) * 0.3);
  ctx.fillStyle = '#2dd4bf'; ctx.strokeStyle = '#0a5a52'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14); ctx.lineTo(10, 0); ctx.lineTo(0, 14); ctx.lineTo(-10, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#eafffb'; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('◆', 0, 4);
  ctx.restore();
}

// Wind-up brass bird: ticks every 0.8s, pulling patrols to it for 6 seconds,
// then a final chirp that carries across the vault.
export class NoiseLure {
  constructor(x, y) {
    this.x = x; this.y = y; this.life = 6; this.tick = 0.2; this.done = false;
    this.lured = 0;
  }
  update(dt, guards, events) {
    if (this.done) return;
    this.life -= dt; this.tick -= dt;
    if (this.tick <= 0 && this.life > 0) {
      this.tick = 0.8;
      events.onLureTick(this);
      for (const g of guards) {
        if (hearNoise(g, this.x, this.y, 265, 'lure')) { g.state = 'distracted'; this.lured++; }
      }
    }
    if (this.life <= 0) {
      this.done = true;
      events.onLureChirp(this);
      for (const g of guards) {
        if (hearNoise(g, this.x, this.y, 345, 'lure')) { g.state = 'distracted'; this.lured++; }
      }
    }
  }
  draw(ctx, time) {
    if (this.done) return;
    const hop = Math.abs(Math.sin(time * 9)) * 5;
    ctx.strokeStyle = 'rgba(245,196,81,0.5)'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 7]);
    ctx.beginPath(); ctx.arc(this.x, this.y, 34 + Math.sin(time * 6) * 8, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.save(); ctx.translate(this.x, this.y - hop);
    ctx.fillStyle = PALETTE.gold; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(11, -6, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2a00'; ctx.beginPath(); ctx.arc(13, -7, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(-20, -9); ctx.stroke(); // wind-up key
    ctx.beginPath(); ctx.arc(-22, -11, 4, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

// Smoke bomb: a 6-second cloud. Inside it cones and cameras cannot fill
// detection — break a chase, cross a lit corridor, vanish from a captain.
export class SmokeCloud {
  constructor(x, y) { this.x = x; this.y = y; this.life = 6; this.radius = 118; }
  update(dt) { this.life -= dt; return this.life > 0; }
  hides(px, py) { return dist(this.x, this.y, px, py) < this.radius; }
  draw(ctx, time) {
    const fade = clamp(this.life / 1.6, 0, 1);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.399 + time * 0.35;
      const rr = this.radius * (0.25 + ((i * 37) % 70) / 100);
      const px = this.x + Math.cos(a) * rr * 0.82;
      const py = this.y + Math.sin(a) * rr * 0.62;
      const pr = 30 + ((i * 53) % 34);
      const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
      g.addColorStop(0, 'rgba(205,216,240,' + (0.34 * fade) + ')');
      g.addColorStop(1, 'rgba(205,216,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(220,230,250,' + (0.55 * fade) + ')'; ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.ellipse(this.x, this.y, this.radius, this.radius * 0.78, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// Water flask: thrown like a stone; on landing it douses every lantern
// within reach and splashes just loudly enough to be a choice, not a gift.
export class WaterFlask {
  constructor(x, y, angle) {
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * 470; this.vy = Math.sin(angle) * 470;
    this.travelled = 0; this.done = false; this.age = 0;
  }
  update(dt, world, events) {
    if (this.done) { this.age += dt; return; }
    const step = 470 * dt;
    this.travelled += step;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.travelled >= 330) {
      this.done = true;
      let doused = 0;
      for (const l of world.lanterns) {
        if (l.lit && dist(this.x, this.y, l.x, l.y) < 138) { l.lit = false; doused++; }
      }
      events.onFlaskSplash(this, doused);
    }
  }
  draw(ctx) {
    if (this.done) return;
    ctx.fillStyle = '#57b6d9'; ctx.strokeStyle = '#1d5a78'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(this.x, this.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#eaf7ff'; ctx.beginPath(); ctx.arc(this.x - 2, this.y - 2, 3, 0, Math.PI * 2); ctx.fill();
  }
}

// 18 feats: named, checkable proofs of a played night. Earned feats show on
// the win report and accumulate on the campaign map.
export const FEATS = [
  { id: 'ghost', name: 'Ghost', test: g => !g.everSeen },
  { id: 'silent', name: 'No Alarm', test: g => g.alarmCount === 0 },
  { id: 'seals', name: 'Seal Thief', test: g => g.sealsTaken >= g.level.sealsNeeded },
  { id: 'relic1', name: 'Relic Hunter', test: g => g.relicsTaken >= 1 },
  { id: 'relic2', name: 'Greedy Ghost', test: g => g.relicsTaken >= 2 && !g.everSeen },
  { id: 'lamps3', name: 'Lamp Killer', test: g => g.dousedCount >= 3 },
  { id: 'lamps5', name: 'Darkness Falls', test: g => g.dousedCount >= 5 },
  { id: 'pick', name: 'Lockpicker', test: g => g.gatesPicked >= 1 },
  { id: 'pick2', name: 'Master of Gates', test: g => g.gatesPicked >= 2 },
  { id: 'lure', name: 'Bird Whisperer', test: g => g.guardsLured >= 2 },
  { id: 'smoke', name: 'Smoke Escape', test: g => g.smokeUsed >= 1 && g.alarmCount === 0 },
  { id: 'flask', name: 'Rain Maker', test: g => g.flasksDoused >= 2 },
  { id: 'tools', name: 'Full Toolkit', test: g => g.luresUsed >= 1 && g.smokeUsed >= 1 && g.flasksUsed >= 1 },
  { id: 'swift', name: 'Before Midnight', test: g => g.levelTime <= 95 },
  { id: 'patient', name: 'Patient Shadow', test: g => g.levelTime >= 180 && !g.everSeen },
  { id: 'dawn', name: 'Dawn Patrol Ghost', test: g => g.difficultyIndex === 2 && !g.everSeen },
  { id: 'sluice', name: 'Water Runner', test: g => !!(g.world.sluice && g.world.sluice.turned) },
  { id: 'untouched', name: 'Untouched', test: g => g.spottedCount === 0 && g.lives >= 2 },
];

export function earnedFeats(game) {
  return FEATS.filter(f => { try { return f.test(game); } catch (e) { return false; } });
}

export const GADGET_KEYS = [
  ['Q', 'LURE'], ['F', 'SMOKE'], ['G', 'FLASK'],
];
