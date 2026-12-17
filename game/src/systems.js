// Interlocking stealth systems: thrown stones, sweeping cameras, blinking
// trip-beams, dust footprints a hound can smell, and the alarm they feed.
import { TUNING, tileCenter, dist, angleDiff, clamp } from './config.js';
import { hasLineOfSight, isWallOnly, tileAt } from './world.js';
import { hearNoise } from './guards.js';

export class Stone {
  constructor(x, y, angle) {
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * TUNING.stoneSpeed;
    this.vy = Math.sin(angle) * TUNING.stoneSpeed;
    this.travelled = 0; this.landed = false; this.age = 0;
  }
  update(dt, world, guards, events) {
    if (this.landed) { this.age += dt; return; }
    const step = TUNING.stoneSpeed * dt;
    this.travelled += step;
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    const t = tileAt(nx, ny);
    if (isWallOnly(world, t.tx, t.ty) || this.travelled >= TUNING.stoneRange) {
      this.landed = true;
      events.onStoneLand(this);
      for (const g of guards) {
        if (hearNoise(g, this.x, this.y, 235, 'stone')) g.state = 'distracted';
      }
      return;
    }
    this.x = nx; this.y = ny;
  }
}

export function makeCamera(spec, index) {
  const c = tileCenter(spec.tx, spec.ty);
  return { id: index, x: c.x, y: c.y, base: spec.base, sweep: spec.sweep,
    angle: spec.base, phase: index * 2.1, detect: 0, cone: 235, fov: 0.72, cooldown: 0 };
}
export function updateCamera(cam, dt, player, world, events) {
  cam.phase += dt * 0.55;
  cam.angle = cam.base + Math.sin(cam.phase) * cam.sweep;
  cam.cooldown = Math.max(0, cam.cooldown - dt);
  const d = dist(cam.x, cam.y, player.x, player.y);
  const toPlayer = Math.atan2(player.y - cam.y, player.x - cam.x);
  const seen = !player.inSmoke && d < cam.cone
    && Math.abs(angleDiff(toPlayer, cam.angle)) < cam.fov / 2
    && hasLineOfSight(world, cam.x, cam.y, player.x, player.y, player.crouching)
    && !(player.terrain === 'reeds' && player.crouching);
  if (seen && cam.cooldown <= 0) {
    cam.detect = clamp(cam.detect + dt * (player.disguised ? 0.35 : 0.85), 0, 1);
    if (cam.detect >= 1) {
      cam.detect = 0.35; cam.cooldown = 4;
      events.onCameraAlarm(cam);
    }
  } else {
    cam.detect = clamp(cam.detect - dt * 0.4, 0, 1);
  }
  return seen;
}

export function makeLaser(spec, index) {
  const a = tileCenter(spec.x1, spec.y1), b = tileCenter(spec.x2, spec.y2);
  return { id: index, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blink: spec.blink, cooldown: 0 };
}
// True in the last half-second before a beam blinks off: it flickers as a warning.
export function laserIsWarning(laser, time) {
  const phase = (time + laser.blink) % 5.6;
  return phase > 3.5 && phase < 4.0;
}
export function laserIsOn(laser, time) {
  // Four seconds on, 1.6 off — a rhythm you can learn and slip through crouched.
  return ((time + laser.blink) % 5.6) < 4.0;
}
function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  return dist(px, py, x1 + dx * t, y1 + dy * t);
}
export function updateLaser(laser, dt, time, player, events) {
  laser.cooldown = Math.max(0, laser.cooldown - dt);
  if (!laserIsOn(laser, time) || laser.cooldown > 0) return false;
  if (player.crouching) return false; // duck under the beam
  if (distanceToSegment(player.x, player.y, laser.x1, laser.y1, laser.x2, laser.y2) < 15) {
    laser.cooldown = 3.5;
    events.onLaserTrip(laser);
    return true;
  }
  return false;
}

export class Footprints {
  constructor() { this.prints = []; this.timer = 0; }
  update(dt, player, guards, events) {
    this.timer -= dt;
    // Dust prints standing up; wet prints for seconds after canal water,
    // even crouched — hounds read the wet trail far longer.
    const wet = (player.wet || 0) > 0;
    if (player.moving && player.terrain !== 'water' && this.timer <= 0
        && (!player.crouching || wet)) {
      this.timer = player.sprinting ? 0.16 : 0.3;
      this.prints.push({ x: player.x, y: player.y, angle: player.angle,
        life: wet ? 14 : 9, wet, side: this.prints.length % 2 });
    }
    for (const p of this.prints) p.life -= dt;
    this.prints = this.prints.filter(p => p.life > 0);
    // A hound that crosses a fresh print follows the trail toward you.
    for (const g of guards) {
      if (g.type !== 'hound' || g.state === 'chase') continue;
      for (const p of this.prints) {
        if (p.life > (p.wet ? 2 : 4) && dist(g.x, g.y, p.x, p.y) < (p.wet ? 58 : 44)) {
          if (hearNoise(g, player.x, player.y, 9999, 'scent')) events.onScent(g);
          break;
        }
      }
    }
  }
  draw(ctx) {
    for (const p of this.prints) {
      ctx.fillStyle = p.wet ? 'rgba(87,182,217,0.75)' : 'rgba(230,205,160,0.5)';
      ctx.save();
      ctx.translate(p.x + (p.side ? 5 : -5), p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = Math.min(0.65, p.life / 9);
      ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

export function playerNoiseRadius(player, upgrades) {
  if (!player.moving || player.crouching) return 0;
  if (player.terrain === 'water') return player.sprinting ? 210 : 132; // splashing carries
  if (player.sprinting) return TUNING.noiseSprint;
  return TUNING.noiseWalk * (upgrades.has('soles') ? 0.55 : 1);
}
