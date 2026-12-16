// Feel systems: particles, screen shake, floating callouts, tweens and noise rings.
import { clamp, lerp } from './config.js';

export class Fx {
  constructor() {
    this.particles = [];
    this.callouts = [];
    this.rings = [];
    this.shake = 0;
    this.tweens = [];
    this.flash = 0;
    this.flashColor = '255,90,90';
  }
  burst(x, y, color, count, speed, life, size) {
    for (let i = 0; i < (count || 14); i++) {
      const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
        life: (life || 0.7) * (0.5 + Math.random() * 0.8), maxLife: life || 0.7,
        color, size: (size || 3) * (0.6 + Math.random() * 0.9),
      });
    }
  }
  dust(x, y, count) { this.burst(x, y, 'rgba(201,168,106,0.55)', count || 5, 34, 0.8, 4); }
  splash(x, y) { this.burst(x, y, 'rgba(120,200,240,0.8)', 12, 80, 0.5, 2.6); }
  sparks(x, y) { this.burst(x, y, '#ffd97a', 18, 150, 0.55, 2.4); }
  callout(x, y, text, color, big) {
    // Keep banners on screen even when the action is at a vault edge.
    const cx = clamp(x, big ? 430 : 190, big ? 850 : 1090);
    this.callouts.push({ x: cx, y, text, color: color || '#eef2ff', life: big ? 2.2 : 1.5, maxLife: big ? 2.2 : 1.5, big: !!big });
  }
  ring(x, y, radius, color) {
    this.rings.push({ x, y, r: 6, maxR: radius, life: 0.65, maxLife: 0.65, color: color || 'rgba(238,242,255,0.5)' });
  }
  addShake(amount) { this.shake = Math.min(16, this.shake + amount); }
  addFlash(color) { this.flash = 0.55; this.flashColor = color || '255,90,90'; }
  tween(obj, prop, to, dur, ease) {
    this.tweens.push({ obj, prop, from: obj[prop], to, t: 0, dur, ease: ease || easeOutCubic });
  }
  update(dt) {
    for (const p of this.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 130 * dt; p.vx *= 0.96;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const c of this.callouts) { c.life -= dt; c.y -= 30 * dt; }
    this.callouts = this.callouts.filter(c => c.life > 0);
    for (const r of this.rings) {
      r.life -= dt;
      r.r = lerp(r.maxR, 6, clamp(r.life / r.maxLife, 0, 1));
    }
    this.rings = this.rings.filter(r => r.life > 0);
    for (const tw of this.tweens) {
      tw.t += dt;
      const k = clamp(tw.t / tw.dur, 0, 1);
      tw.obj[tw.prop] = lerp(tw.from, tw.to, tw.ease(k));
    }
    this.tweens = this.tweens.filter(tw => tw.t < tw.dur);
    this.shake = Math.max(0, this.shake - dt * 42);
    this.flash = Math.max(0, this.flash - dt * 1.6);
  }
  shakeOffset(time) {
    if (this.shake <= 0.1) return { x: 0, y: 0 };
    return {
      x: Math.sin(time * 91) * this.shake * 0.6,
      y: Math.cos(time * 113) * this.shake * 0.6,
    };
  }
  draw(ctx) {
    for (const r of this.rings) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = clamp(r.life / r.maxLife, 0, 1) * 0.8;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const c of this.callouts) {
      const a = clamp(c.life / c.maxLife, 0, 1);
      ctx.font = (c.big ? '800 30px' : '700 17px') + ' system-ui, sans-serif';
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(5,8,18,0.75)';
      const w = ctx.measureText(c.text).width + 18;
      roundRect(ctx, c.x - w / 2, c.y - (c.big ? 34 : 24), w, c.big ? 42 : 30, 8); ctx.fill();
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y - (c.big ? 6 : 4));
    }
    ctx.globalAlpha = 1;
  }
}
export function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
export function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
