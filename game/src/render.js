// Rendering: moonlit adobe vaults, readable vision cones, guards you can tell
// apart at a glance, and a HUD that always shows the objective and your risk.
import { VIEW_W, VIEW_H, HUD_H, TILE, COLS, ROWS, PALETTE, STATE_LABEL, STATE_COLOR, formatTime, clamp, dist } from './config.js';
import { isWallOnly, tileAt } from './world.js';
import { roundRect } from './fx.js';
import { laserIsOn, laserIsWarning } from './systems.js';

function hash(tx, ty) { let h = (tx * 374761393 + ty * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }

export function drawWorld(ctx, game) {
  const { world, time } = game;
  ctx.fillStyle = PALETTE.deep;
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const x = tx * TILE, y = HUD_H + ty * TILE, k = tx + ',' + ty, h = hash(tx, ty);
      ctx.fillStyle = (tx + ty) % 2 ? PALETTE.floor : PALETTE.floorAlt;
      ctx.fillRect(x, y, TILE, TILE);
      if (h > 0.72) { // worn rug / packed-earth patch, deterministic per tile
        ctx.fillStyle = h > 0.88 ? 'rgba(150,70,70,0.35)' : 'rgba(201,168,106,0.16)';
        ctx.fillRect(x + 5, y + 5, TILE - 10, TILE - 10);
        ctx.strokeStyle = 'rgba(245,196,81,0.25)'; ctx.strokeRect(x + 9, y + 9, TILE - 18, TILE - 18);
      }
      if (world.water.has(k)) drawWaterTile(ctx, x, y, time, tx, ty);
      if (world.reeds.has(k)) drawReeds(ctx, x, y, time, tx, ty);
    }
  }
  drawExitGate(ctx, game);
  for (const s of world.seals) if (!s.taken) drawSeal(ctx, s, time);
  if (world.sluice) drawSluice(ctx, world.sluice, time);
  if (world.disguise && !world.disguise.taken) drawDisguisePickup(ctx, world.disguise, time);
  for (const p of world.stonePiles) if (!p.taken) drawStonePile(ctx, p);
  for (const l of world.lanterns) drawLantern(ctx, l, time);
  for (const g of world.gates || []) drawIronGate(ctx, g, time);
  // Crates then walls, so cover reads as solid blocks you hide behind.
  for (const k of world.crates) { const [tx, ty] = k.split(',').map(Number); drawCrate(ctx, tx * TILE, HUD_H + ty * TILE); }
  for (const k of world.walls) { const [tx, ty] = k.split(',').map(Number); drawWall(ctx, world, tx, ty); }
}

function drawWaterTile(ctx, x, y, time, tx, ty) {
  ctx.fillStyle = PALETTE.water; ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = 'rgba(140,220,250,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const yy = y + 12 + i * 16 + Math.sin(time * 2 + tx + i * 2) * 2;
    ctx.beginPath();
    ctx.moveTo(x + 4, yy);
    ctx.quadraticCurveTo(x + 20, yy - 5, x + 36, yy);
    ctx.stroke();
  }
}
function drawReeds(ctx, x, y, time, tx, ty) {
  ctx.fillStyle = 'rgba(46,110,80,0.55)'; ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = '#57c98a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const bx = x + 6 + hash(tx * 7 + i, ty) * 28;
    const sway = Math.sin(time * 1.8 + i + tx) * 3;
    ctx.beginPath(); ctx.moveTo(bx, y + 38); ctx.quadraticCurveTo(bx + sway, y + 20, bx + sway * 1.6, y + 5 + hash(i, ty * 3) * 8); ctx.stroke();
  }
}
function drawWall(ctx, world, tx, ty) {
  const x = tx * TILE, y = HUD_H + ty * TILE;
  ctx.fillStyle = PALETTE.adobe; ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = PALETTE.adobeTop; ctx.fillRect(x, y, TILE, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, y + TILE - 7, TILE, 7);
  ctx.strokeStyle = 'rgba(60,32,18,0.55)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  ctx.beginPath();
  ctx.moveTo(x, y + 20); ctx.lineTo(x + TILE, y + 20);
  const off = (ty % 2) * 20;
  ctx.moveTo(x + ((off + 13) % TILE), y + 12); ctx.lineTo(x + ((off + 13) % TILE), y + 20);
  ctx.moveTo(x + ((off + 26) % TILE), y + 20); ctx.lineTo(x + ((off + 26) % TILE), y + 33);
  ctx.stroke();
  if (!isWallOnly(world, tx, ty + 1)) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y + TILE, TILE, 6); }
}
function drawCrate(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 3, y + 6, TILE - 2, TILE - 2);
  ctx.fillStyle = '#9a6b3f'; ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
  ctx.fillStyle = '#b58550'; ctx.fillRect(x + 2, y + 2, TILE - 4, 12);
  ctx.strokeStyle = '#5e3d20'; ctx.lineWidth = 3; ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
  ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + TILE - 3, y + TILE - 3);
  ctx.moveTo(x + TILE - 3, y + 3); ctx.lineTo(x + 3, y + TILE - 3); ctx.stroke();
  ctx.fillStyle = '#f5c451'; ctx.font = '700 10px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('COVER', x + TILE / 2, y + TILE - 7);
}
function drawExitGate(ctx, game) {
  const e = game.world.exit, ready = game.objectiveDone;
  const pulse = 0.6 + Math.sin(game.time * 4) * 0.4;
  ctx.save();
  ctx.fillStyle = ready ? 'rgba(126,231,135,0.30)' : 'rgba(126,231,135,0.12)';
  ctx.fillRect(e.x - 20, e.y - 20, 40, 40);
  ctx.strokeStyle = ready ? PALETTE.green : 'rgba(126,231,135,0.55)';
  ctx.lineWidth = ready ? 4 : 2;
  ctx.strokeRect(e.x - 18, e.y - 18, 36, 36);
  ctx.fillStyle = PALETTE.green;
  ctx.font = '900 15px system-ui'; ctx.textAlign = 'center';
  ctx.globalAlpha = ready ? pulse : 0.8;
  ctx.fillText('EXIT', e.x, e.y - 24);
  ctx.font = '900 22px system-ui';
  ctx.fillText('➜', e.x, e.y + 8);
  ctx.restore();
}
function drawSeal(ctx, s, time) {
  const bob = Math.sin(time * 3 + s.spin) * 3;
  const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, 30);
  glow.addColorStop(0, 'rgba(245,196,81,0.55)'); glow.addColorStop(1, 'rgba(245,196,81,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(s.x, s.y + bob, 30, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(s.x, s.y + bob); ctx.rotate(Math.sin(time * 2 + s.spin) * 0.25);
  ctx.fillStyle = PALETTE.gold; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a4d00'; ctx.font = '900 15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('✦', 0, 5);
  ctx.restore();
  label(ctx, s.x, s.y - 24 + bob, 'SEAL', PALETTE.gold);
}
function drawSluice(ctx, s, time) {
  ctx.save(); ctx.translate(s.x, s.y);
  ctx.fillStyle = '#3b4a73'; ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = s.turned ? PALETTE.teal : PALETTE.waterLight; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.rotate(s.turned ? time * 1.6 : s.progress * 2.4);
  ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); ctx.stroke();
  }
  ctx.restore();
  label(ctx, s.x, s.y - 30, s.turned ? 'SLUICE OPEN ✓' : 'SLUICE — hold E', s.turned ? PALETTE.teal : PALETTE.waterLight);
  if (!s.turned && s.progress > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(s.x - 26, s.y + 24, 52, 8);
    ctx.fillStyle = PALETTE.teal; ctx.fillRect(s.x - 26, s.y + 24, 52 * clamp(s.progress, 0, 1), 8);
  }
}
function drawDisguisePickup(ctx, d, time) {
  const bob = Math.sin(time * 2.6) * 2.5;
  ctx.fillStyle = '#e8b04b';
  ctx.beginPath(); ctx.moveTo(d.x, d.y - 16 + bob); ctx.lineTo(d.x + 14, d.y + 14 + bob); ctx.lineTo(d.x - 14, d.y + 14 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(d.x, d.y - 8 + bob, 7, 0, Math.PI * 2); ctx.fill();
  label(ctx, d.x, d.y - 26 + bob, 'DISGUISE', '#ffd97a');
}
function drawStonePile(ctx, p) {
  ctx.fillStyle = '#aeb9d4';
  [[-8, 4, 7], [7, 5, 8], [0, -4, 7]].forEach(([dx, dy, r]) => {
    ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, r, 0, Math.PI * 2); ctx.fill();
  });
  label(ctx, p.x, p.y - 18, '+STONES', '#cfe0ff');
}
function drawLantern(ctx, l, time) {
  if (l.lit) {
    const flick = 0.9 + Math.sin(time * 11 + l.flicker) * 0.08;
    const glow = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, 118 * flick);
    glow.addColorStop(0, 'rgba(255,190,90,0.42)');
    glow.addColorStop(0.55, 'rgba(255,170,70,0.16)');
    glow.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(l.x, l.y, 118 * flick, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#2a2f45'; ctx.fillRect(l.x - 7, l.y - 12, 14, 22);
  ctx.fillStyle = l.lit ? '#ffd97a' : '#4a526e'; ctx.fillRect(l.x - 4, l.y - 8, 8, 13);
  ctx.strokeStyle = '#11162a'; ctx.lineWidth = 2; ctx.strokeRect(l.x - 7, l.y - 12, 14, 22);
  if (!l.lit) label(ctx, l.x, l.y - 20, 'doused', '#8fa0c4');
}
function drawIronGate(ctx, g, time) {
  const x = g.x - 20, y = g.y - 20;
  ctx.save();
  if (g.open) {
    ctx.strokeStyle = 'rgba(159,176,212,0.5)'; ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, 10, 36);
    label(ctx, g.x, g.y - 26, 'GATE OPEN ✓', PALETTE.teal);
    ctx.restore(); return;
  }
  ctx.fillStyle = '#232a42'; ctx.fillRect(x, y, 40, 40);
  ctx.strokeStyle = '#9fb0d4'; ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(x + 6 + i * 10, y + 3); ctx.lineTo(x + 6 + i * 10, y + 37); ctx.stroke();
  }
  ctx.strokeStyle = '#c8d4f2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 2, y + 12); ctx.lineTo(x + 38, y + 12);
  ctx.moveTo(x + 2, y + 29); ctx.lineTo(x + 38, y + 29); ctx.stroke();
  const pulse = 0.75 + Math.sin(time * 5) * 0.25;
  ctx.fillStyle = PALETTE.gold; ctx.globalAlpha = pulse;
  ctx.beginPath(); ctx.arc(g.x, g.y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = '#3a2a00';
  ctx.font = '900 12px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('⚿', g.x, g.y + 4);
  label(ctx, g.x, g.y - 26, 'LOCKED GATE — hold E to pick', PALETTE.gold);
  if (g.progress > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(g.x - 26, g.y + 24, 52, 8);
    ctx.fillStyle = PALETTE.gold; ctx.fillRect(g.x - 26, g.y + 24, 52 * clamp(g.progress, 0, 1), 8);
  }
  ctx.restore();
}
export function label(ctx, x, y, text, color) {
  ctx.font = '800 12px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  roundRect(ctx, x - w / 2, y - 13, w, 17, 6); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

// Vision cone as a raycast fan so walls visibly cut the light — safe shadow reads instantly.
export function drawCone(ctx, world, x, y, angle, fov, range, fill, edge) {
  const rays = 26;
  ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 0; i <= rays; i++) {
    const a = angle - fov / 2 + (fov * i) / rays;
    let d = range;
    for (let step = 14; step <= range; step += 11) {
      const px = x + Math.cos(a) * step, py = y + Math.sin(a) * step;
      const t = tileAt(px, py);
      if (isWallOnly(world, t.tx, t.ty)) { d = step; break; }
    }
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.6; ctx.stroke();
}

export function drawGuard(ctx, g, time, showIntent) {
  const bob = Math.sin(g.bobPhase) * 1.6;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(g.x, g.y + 14, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Robe: a readable triangle pointing where he faces.
  ctx.save(); ctx.translate(g.x, g.y + bob * 0.3); ctx.rotate(g.angle);
  ctx.fillStyle = g.color;
  ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-13, 13); ctx.lineTo(-17, 0); ctx.lineTo(-13, -13); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f2d5b8'; ctx.beginPath(); ctx.arc(3, 0, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = g.state === 'chase' ? '#ff5a5a' : '#fff7e6';
  ctx.beginPath(); ctx.arc(1, 0, 9.5, Math.PI * 0.55, Math.PI * 1.45); ctx.fill(); // turban band
  ctx.fillStyle = '#1c243f';
  ctx.beginPath(); ctx.arc(9, -3, 1.8, 0, Math.PI * 2); ctx.arc(9, 3, 1.8, 0, Math.PI * 2); ctx.fill();
  if (g.type === 'lantern') {
    ctx.fillStyle = '#ffd97a'; ctx.fillRect(16, 8, 9, 11);
    ctx.strokeStyle = '#2a2f45'; ctx.strokeRect(16, 8, 9, 11);
  }
  if (g.type === 'captain') { ctx.fillStyle = '#fff'; ctx.font = '900 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', -6, 4); }
  ctx.restore();
  if (g.type === 'hound') drawHound(ctx, g, time);
  // State label + detection arc: intent in words, every moment.
  const stateText = STATE_LABEL[g.state];
  ctx.font = '900 13px system-ui, sans-serif';
  const w = ctx.measureText(stateText).width + 14;
  ctx.fillStyle = 'rgba(5,8,18,0.82)';
  roundRect(ctx, g.x - w / 2, g.y - 46, w, 19, 7); ctx.fill();
  ctx.fillStyle = STATE_COLOR[g.state]; ctx.textAlign = 'center';
  ctx.fillText(stateText, g.x, g.y - 32);
  if (showIntent) label(ctx, g.x, g.y - 52, g.intent || '', '#dbe6ff');
  if (g.detect > 0.03) {
    ctx.strokeStyle = g.detect > 0.75 ? PALETTE.red : PALETTE.amber;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(g.x, g.y, 21, -Math.PI / 2, -Math.PI / 2 + g.detect * Math.PI * 2); ctx.stroke();
    ctx.font = '900 20px system-ui'; ctx.fillStyle = g.detect > 0.75 ? PALETTE.red : PALETTE.amber;
    ctx.fillText(g.state === 'chase' ? '!' : '?', g.x + 20, g.y - 16);
  }
}
function drawHound(ctx, g, time) {
  const hx = g.x - Math.cos(g.angle) * 30 + Math.sin(time * 3 + g.id) * 4;
  const hy = g.y - Math.sin(g.angle) * 30 + Math.cos(time * 2.6 + g.id) * 4;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(g.angle);
  ctx.fillStyle = '#8a6a4a';
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(15, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5e4630';
  ctx.beginPath(); ctx.ellipse(11, -7, 5, 3, 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-22, -6 + Math.sin(time * 9) * 4, -26, -2); ctx.stroke();
  ctx.restore();
  label(ctx, hx, hy - 18, 'HOUND', '#e3c8ff');
}

export function drawPlayer(ctx, p, time) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  if (p.hidden) {
    ctx.strokeStyle = 'rgba(45,212,191,0.8)'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(p.x, p.y, 24 + Math.sin(time * 4) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const squash = p.crouching ? 0.78 : 1;
  ctx.scale(1, squash);
  ctx.fillStyle = p.disguised ? '#e8b04b' : '#159a8c';
  ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-13, 14); ctx.lineTo(-18, 0); ctx.lineTo(-13, -14); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = p.disguised ? '#8a5a00' : '#0a5a52'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#f2d5b8'; ctx.beginPath(); ctx.arc(3, 0, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.disguised ? '#fff7e6' : '#eef2ff';
  ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); // scarf / turban
  ctx.fillStyle = '#1c243f';
  ctx.beginPath(); ctx.arc(9, -3, 1.8, 0, Math.PI * 2); ctx.arc(9, 3, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  label(ctx, p.x, p.y - 30, p.disguised ? 'YOU · DISGUISED' : (p.hidden ? 'YOU · HIDDEN' : 'YOU'), '#7ef0dd');
}

export function drawCamerasAndLasers(ctx, game) {
  const { world, cameras, lasers, time } = game;
  for (const cam of cameras) {
    drawCone(ctx, world, cam.x, cam.y, cam.angle, cam.fov, cam.cone,
      cam.detect > 0.4 ? 'rgba(255,90,90,0.26)' : PALETTE.camCone, 'rgba(140,200,255,0.65)');
    ctx.fillStyle = '#22304f'; roundRect(ctx, cam.x - 11, cam.y - 11, 22, 22, 5); ctx.fill();
    ctx.strokeStyle = '#9fd0ff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = cam.detect > 0.4 ? PALETTE.red : '#9fd0ff';
    ctx.beginPath(); ctx.arc(cam.x + Math.cos(cam.angle) * 5, cam.y + Math.sin(cam.angle) * 5, 5, 0, Math.PI * 2); ctx.fill();
    label(ctx, cam.x, cam.y - 20, 'CAMERA', '#9fd0ff');
  }
  for (const laser of lasers) {
    const on = laserIsOn(laser, time) && !(laserIsWarning(laser, time) && Math.sin(time * 26) > 0.2);
    ctx.fillStyle = '#39466b';
    ctx.beginPath(); ctx.arc(laser.x1, laser.y1, 8, 0, Math.PI * 2); ctx.arc(laser.x2, laser.y2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = on ? 'rgba(255,60,80,0.95)' : 'rgba(255,60,80,0.18)';
    ctx.lineWidth = on ? 3.5 : 1.5;
    ctx.setLineDash(on ? [] : [7, 9]);
    ctx.beginPath(); ctx.moveTo(laser.x1, laser.y1); ctx.lineTo(laser.x2, laser.y2); ctx.stroke();
    ctx.setLineDash([]);
    if (on) label(ctx, (laser.x1 + laser.x2) / 2, (laser.y1 + laser.y2) / 2 - 12, 'TRIP-BEAM · CROUCH', '#ff8a96');
  }
}

export function drawHud(ctx, game) {
  ctx.fillStyle = 'rgba(7,11,24,0.96)'; ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = PALETTE.gold; ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink; ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(game.level.name.toUpperCase(), 16, 27);
  ctx.fillStyle = PALETTE.teal; ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('◎ ' + game.level.objective, 16, 54);
  ctx.fillStyle = PALETTE.dim; ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('12 NIGHTS · 24 RELICS · 18 FEATS · 3 DIFFICULTIES · 6 GUARD TYPES · 3 GADGETS · GHOST = NEVER SEEN', 16, 72);

  const stats = [
    ['SEALS', game.sealsTaken + '/' + game.level.sealsNeeded + (game.world.sluice ? (game.world.sluice.turned ? '  SLUICE ✓' : '  SLUICE ○') : ''), PALETTE.gold],
    ['STONES', '●'.repeat(Math.min(8, game.stones)) + ' ' + game.stones, '#cfe0ff'],
    ['TIME', formatTime(game.levelTime), PALETTE.ink],
    ['SCORE', String(game.liveScore()), PALETTE.green],
    ['LIVES', '♥'.repeat(Math.max(0, game.lives)), PALETTE.red],
  ];
  let x = 760;
  for (const [name, value, color] of stats) {
    ctx.fillStyle = PALETTE.dim; ctx.font = '800 11px system-ui'; ctx.fillText(name, x, 22);
    ctx.fillStyle = color; ctx.font = '900 20px system-ui'; ctx.fillText(value, x, 47);
    x += name === 'SEALS' ? 150 : 92;
  }
  // Detection eye: the single number that tells you how close you are to blown.
  const d = game.maxDetect;
  ctx.fillStyle = PALETTE.dim; ctx.font = '800 11px system-ui'; ctx.fillText('DETECTION', 760, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; roundRect(ctx, 845, 56, 300, 13, 6); ctx.fill();
  ctx.fillStyle = d > 0.75 ? PALETTE.red : d > 0.38 ? PALETTE.amber : PALETTE.teal;
  if (d > 0.01) { roundRect(ctx, 845, 56, 300 * clamp(d, 0, 1), 13, 6); ctx.fill(); }
  ctx.fillStyle = PALETTE.ink; ctx.font = '900 13px system-ui';
  ctx.fillText(game.alarmCount > 0 ? 'ALARMS ' + game.alarmCount : (d > 0.38 ? 'THEY SUSPECT…' : 'UNSEEN'), 1160, 67);
  // Gadget belt: always visible, counts and keys at a glance.
  const belt = [
    ['Q LURE', game.gadgets.lure, PALETTE.gold],
    ['F SMOKE', game.gadgets.smoke, '#dbe6ff'],
    ['G FLASK', game.gadgets.flask, '#9fd0ff'],
    ['RELICS', game.relicsTaken + '/2', PALETTE.teal],
    ['MODE', game.difficulty().name, PALETTE.amber],
  ];
  let bx = 16;
  for (const [name, value, color] of belt) {
    ctx.fillStyle = 'rgba(7,11,24,0.88)';
    roundRect(ctx, bx, VIEW_H - 44, name === 'MODE' ? 168 : 118, 34, 9); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = PALETTE.dim; ctx.font = '800 11px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(name, bx + 10, VIEW_H - 29);
    ctx.fillStyle = color; ctx.font = '900 17px system-ui';
    ctx.fillText(String(value), bx + (name === 'MODE' ? 62 : 78), VIEW_H - 20);
    bx += name === 'MODE' ? 178 : 128;
  }
  if (game.player.disguised) {
    ctx.fillStyle = 'rgba(232,176,75,0.22)';
    roundRect(ctx, 470, 8, 272, 30, 9); ctx.fill();
    ctx.strokeStyle = '#e8b04b'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ffd97a'; ctx.font = '900 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('DISGUISED — keep your distance', 606, 29);
    ctx.textAlign = 'left';
  }
}

export function drawAimLine(ctx, game) {
  const p = game.player;
  if (!game.mouse.inside || game.state !== 'play') return;
  const d = Math.min(dist(p.x, p.y, game.mouse.x, game.mouse.y), 340);
  const a = Math.atan2(game.mouse.y - p.y, game.mouse.x - p.x);
  ctx.strokeStyle = 'rgba(238,242,255,0.4)'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(245,196,81,0.85)';
  ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 9, 0, Math.PI * 2); ctx.stroke();
}
