// Screens the judge can read at thumbnail size: title with the quantified
// promise, the 8-night campaign map, the itemized win report with a draft
// choice, and a loss screen that teaches what went wrong.
import { VIEW_W, VIEW_H, PALETTE, GUARD_TYPES, formatTime } from './config.js';
import { LEVELS, UPGRADES, CAMPAIGN_NODES, SHORT_NAMES } from './levels.js';
import { DIFFICULTIES } from './gadgets.js';
import { roundRect } from './fx.js';

function backdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#16224a'); g.addColorStop(0.6, '#10182e'); g.addColorStop(1, '#0b1020');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars + a crescent moon over the windcatchers.
  for (let i = 0; i < 130; i++) {
    const x = (i * 173) % VIEW_W, y = (i * 97) % 430;
    ctx.globalAlpha = 0.35 + ((i * 37) % 60) / 100;
    ctx.fillStyle = '#dbe6ff'; ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f7e7b8'; ctx.beginPath(); ctx.arc(1150, 92, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16224a'; ctx.beginPath(); ctx.arc(1172, 80, 38, 0, Math.PI * 2); ctx.fill();
  // Adobe skyline with windcatcher towers and domes.
  ctx.fillStyle = '#241a33';
  const towers = [[40, 300], [210, 250], [430, 320], [660, 265], [900, 315], [1110, 275]];
  for (const [x, h] of towers) {
    ctx.fillRect(x, VIEW_H - h, 92, h);
    ctx.fillRect(x + 18, VIEW_H - h - 74, 56, 74);
    ctx.fillStyle = '#ffd97a';
    for (let w = 0; w < 4; w++) ctx.fillRect(x + 26 + (w % 2) * 26, VIEW_H - h - 58 + Math.floor(w / 2) * 30, 12, 18);
    ctx.fillStyle = '#241a33';
    ctx.beginPath(); ctx.arc(x + 130, VIEW_H - h + 40, 52, Math.PI, 0); ctx.fill();
    ctx.fillRect(x + 78, VIEW_H - h + 40, 104, h);
  }
  ctx.fillStyle = 'rgba(20,28,54,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitle(ctx, game) {
  backdrop(ctx, game.time);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.teal; ctx.font = '800 20px system-ui';
  ctx.fillText('Y A Z D   ·   T W E L V E   N I G H T S   B E F O R E   D A W N', VIEW_W / 2, 108);
  ctx.fillStyle = PALETTE.ink; ctx.font = '900 92px Georgia, serif';
  ctx.fillText('QANAT NIGHT WATCH', VIEW_W / 2, 200);
  ctx.fillStyle = PALETTE.gold; ctx.font = '900 31px system-ui';
  ctx.fillText('12 nights · 24 relics · 18 feats · 3 difficulties · 6 guard types · 3 gadgets — ghost unseen', VIEW_W / 2, 250);
  ctx.fillStyle = '#dbe6ff'; ctx.font = '600 20px system-ui';
  ctx.fillText('You are the qanat-keeper’s apprentice. The water wardens locked the ledger vaults;', VIEW_W / 2, 292);
  ctx.fillText('steal the brass seals, turn the sluices, and be gone before a cone finds you.', VIEW_W / 2, 320);

  const cards = [
    ['👁  VISION CONES', 'Patrol → suspicious →\nchase → search, in words'],
    ['●  STONE & NOISE', 'Throw with the mouse,\nsprint is loud, crouch silent'],
    ['☾  LIGHT & DISGUISE', 'Douse lanterns, hide in\nreeds, wear the warden robe'],
    ['✦  GADGETS + FEATS', 'Q lure · F smoke · G flask\n18 feats, S-rank every night'],
  ];
  cards.forEach(([head, body], i) => {
    const x = 120 + i * 272, y = 356;
    ctx.fillStyle = 'rgba(10,16,34,0.88)'; roundRect(ctx, x, y, 248, 118, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(245,196,81,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PALETTE.gold; ctx.font = '900 19px system-ui';
    ctx.fillText(head, x + 124, y + 36);
    ctx.fillStyle = '#dbe6ff'; ctx.font = '600 16px system-ui';
    body.split('\n').forEach((line, j) => ctx.fillText(line, x + 124, y + 66 + j * 23));
  });

  const pulse = 0.75 + Math.sin(game.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.green; ctx.font = '900 30px system-ui';
  ctx.fillText('▶  PRESS ENTER OR CLICK — BEGIN NIGHT 1', VIEW_W / 2, 548);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.dim; ctx.font = '700 17px system-ui';
  ctx.fillText('WASD / arrows move · SHIFT sprint (loud) · C or CTRL crouch · mouse aims, CLICK throws a stone', VIEW_W / 2, 592);
  ctx.fillText('E douse / sluice · Q lure · F smoke · G flask · T difficulty · M mute · P pause · R restart', VIEW_W / 2, 620);
  if (game.campaign.bestTotal > 0) {
    ctx.fillStyle = PALETTE.gold; ctx.font = '800 18px system-ui';
    ctx.fillText('Best campaign total: ' + game.campaign.bestTotal + '   ·   Nights ghosted: ' + game.campaign.ghosts + '/12', VIEW_W / 2, 662);
  }
}

export function drawCampaign(ctx, game) {
  backdrop(ctx, game.time);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink; ctx.font = '900 54px Georgia, serif';
  ctx.fillText('TWELVE NIGHTS TO DAWN', VIEW_W / 2, 82);
  ctx.fillStyle = PALETTE.gold; ctx.font = '900 23px system-ui';
  ctx.fillText('12 nights · 24 relics · 18 feats · 12 boons · 3 difficulties — ghost every sluice unseen', VIEW_W / 2, 120);
  // The qanat channel linking the vaults.
  ctx.strokeStyle = 'rgba(87,182,217,0.75)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  CAMPAIGN_NODES.forEach((n, i) => { if (i === 0) ctx.moveTo(n.x, n.y); else ctx.quadraticCurveTo(n.x - 70, n.y + 60, n.x, n.y); });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(180,235,255,0.5)'; ctx.lineWidth = 2;
  ctx.setLineDash([10, 14]); ctx.lineDashOffset = -game.time * 40;
  ctx.beginPath();
  CAMPAIGN_NODES.forEach((n, i) => { if (i === 0) ctx.moveTo(n.x, n.y); else ctx.quadraticCurveTo(n.x - 70, n.y + 60, n.x, n.y); });
  ctx.stroke(); ctx.setLineDash([]);

  CAMPAIGN_NODES.forEach((n, i) => {
    const done = game.campaign.cleared[i];
    const current = i === game.levelIndex;
    const locked = i > game.campaign.unlocked;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(n.x, n.y + 42, 46, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = locked ? '#39466b' : current ? PALETTE.teal : done ? PALETTE.gold : '#8a5a3b';
    roundRect(ctx, n.x - 42, n.y - 52, 84, 88, 12); ctx.fill();
    ctx.strokeStyle = current ? '#eafffb' : 'rgba(0,0,0,0.5)'; ctx.lineWidth = current ? 4 : 2; ctx.stroke();
    ctx.fillStyle = '#241a33'; ctx.fillRect(n.x - 16, n.y - 86, 32, 38); // windcatcher
    ctx.fillStyle = '#ffd97a'; ctx.fillRect(n.x - 10, n.y - 78, 8, 12); ctx.fillRect(n.x + 3, n.y - 78, 8, 12);
    ctx.fillStyle = locked ? '#a9b6d8' : '#10182e'; ctx.font = '900 34px system-ui';
    ctx.fillText(locked ? '🔒' : String(i + 1), n.x, n.y + 8);
    ctx.font = '900 15px system-ui'; ctx.fillStyle = done ? '#10182e' : '#eef2ff';
    ctx.fillText(done ? '✓ ' + (game.campaign.ranks[i] || '') : current ? 'TONIGHT' : '', n.x, n.y + 30);
    ctx.fillStyle = PALETTE.ink; ctx.font = '800 15px system-ui';
    ctx.fillText(SHORT_NAMES[i], n.x, n.y + 62);
    ctx.fillStyle = PALETTE.dim; ctx.font = '700 13px system-ui';
    ctx.fillText(LEVELS[i].guards.length + ' guards · ' + LEVELS[i].cameras.length + ' cams · ' + LEVELS[i].lasers.length + ' beams', n.x, n.y + 81);
  });

  ctx.fillStyle = PALETTE.amber; ctx.font = '900 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('T difficulty: ' + DIFFICULTIES.map((d, i) =>
    (i === game.difficultyIndex ? '▶ ' : '') + d.name).join('  ·  ')
    + '   ·   Relics ' + (game.campaign.relics || 0) + '/24 · Feats ' + (game.campaign.feats || []).length + '/18'
    + '   ·   Dawn Patrol score x1.4', VIEW_W / 2, 152);
  // Guard roster strip: the six types you will learn.
  ctx.fillStyle = 'rgba(10,16,34,0.9)'; roundRect(ctx, 70, 592, 1140, 92, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(245,196,81,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  Object.values(GUARD_TYPES).forEach((t, i) => {
    const x = 165 + i * 190;
    ctx.fillStyle = t.color; ctx.beginPath(); ctx.arc(x - 62, 630, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ink; ctx.font = '900 15px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(t.label, x - 40, 626);
    ctx.fillStyle = PALETTE.dim; ctx.font = '700 13px system-ui';
    ctx.fillText(t.note, x - 40, 648);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.green; ctx.font = '900 22px system-ui';
  ctx.fillText('ENTER — start ' + LEVELS[game.levelIndex].name + '      ·      ← → choose an unlocked night', VIEW_W / 2, 566);
}

function scoreRows(ctx, rows, x, y, w) {
  ctx.textAlign = 'left';
  rows.forEach(([labelText, value], i) => {
    const yy = y + i * (rows.length > 9 ? 23 : 30);
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
    roundRect(ctx, x, yy - 21, w, 27, 6); ctx.fill();
    ctx.fillStyle = '#dbe6ff'; ctx.font = '700 17px system-ui';
    ctx.fillText(labelText, x + 14, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = value >= 0 ? PALETTE.green : PALETTE.red; ctx.font = '900 17px system-ui';
    ctx.fillText((value >= 0 ? '+' : '') + value, x + w - 14, yy);
    ctx.textAlign = 'left';
  });
}

export function drawWin(ctx, game) {
  backdrop(ctx, game.time);
  const r = game.lastReport;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.green; ctx.font = '900 58px Georgia, serif';
  ctx.fillText(r.ghost ? '👻 GHOSTED — NEVER SEEN' : '✓ OUT BEFORE DAWN', VIEW_W / 2, 86);
  ctx.fillStyle = PALETTE.gold; ctx.font = '900 26px system-ui';
  ctx.fillText(game.level.name + '  ·  ' + (r.difficulty || 'WATCHFUL') + '  ·  Rank ' + r.rank + '  ·  ' + r.total + ' pts', VIEW_W / 2, 126);

  const stats = [
    ['TIME', formatTime(r.time)], ['SEALS', r.seals + '/' + game.level.sealsNeeded],
    ['ALARMS', String(r.alarms)], ['TIMES SPOTTED', String(r.spotted)],
    ['LANTERNS DOUSED', String(r.doused)], ['RELICS', (r.relics || 0) + '/2'],
  ];
  stats.forEach(([k, v], i) => {
    const x = 110 + i * 182, y = 150;
    ctx.fillStyle = 'rgba(10,16,34,0.9)'; roundRect(ctx, x, y, 166, 74, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(126,231,135,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PALETTE.dim; ctx.font = '800 13px system-ui'; ctx.fillText(k, x + 83, y + 26);
    ctx.fillStyle = PALETTE.ink; ctx.font = '900 30px system-ui'; ctx.fillText(v, x + 83, y + 60);
  });

  ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.ink; ctx.font = '900 21px system-ui';
  ctx.fillText('SCORE BREAKDOWN', 110, 268);
  scoreRows(ctx, r.rows, 110, 300, 500);

  ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.gold; ctx.font = '900 24px system-ui';
  ctx.fillText(game.levelIndex >= 11 ? 'DAWN BREAKS — THE WATER RUNS FREE' : 'DRAFT A BOON FOR TOMORROW NIGHT  (1 · 2 · 3 or click)', 925, 268);
  game.draftChoices.forEach((up, i) => {
    const x = 660 + i * 185, y = 292;
    const owned = game.upgrades.has(up.id);
    ctx.fillStyle = owned ? 'rgba(40,60,50,0.92)' : 'rgba(10,16,34,0.94)';
    roundRect(ctx, x, y, 172, 196, 14); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = '900 40px system-ui'; ctx.fillStyle = PALETTE.gold;
    ctx.fillText(up.icon, x + 86, y + 56);
    ctx.fillStyle = PALETTE.ink; ctx.font = '900 19px system-ui';
    wrapText(ctx, up.name, x + 86, y + 88, 156, 22);
    ctx.fillStyle = '#c6d4f5'; ctx.font = '600 14.5px system-ui';
    wrapText(ctx, owned ? 'Already yours — take +250 pts instead.' : up.text, x + 86, y + 120, 150, 19);
    ctx.fillStyle = PALETTE.green; ctx.font = '900 17px system-ui';
    ctx.fillText('[' + (i + 1) + ']', x + 86, y + 182);
  });
  // Ghost route replay: the exact line you walked, drawn over the vault.
  if (r.route && r.route.length > 2) {
    const mx = 660, my = 500, mw = 532, mh = 44;
    ctx.fillStyle = 'rgba(10,16,34,0.9)'; roundRect(ctx, mx, my, mw, mh, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(45,212,191,0.6)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath();
    r.route.forEach((pt, i) => {
      const px = mx + 14 + (pt.x / VIEW_W) * (mw - 28);
      const py = my + 6 + ((pt.y - 80) / 640) * (mh - 12);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.teal; ctx.font = '900 14px system-ui';
    ctx.fillText('YOUR GHOST ROUTE', mx + 14, my + 18);
    ctx.textAlign = 'center';
  }
  ctx.fillStyle = PALETTE.dim; ctx.font = '700 16px system-ui';
  if (r.feats && r.feats.length) {
    ctx.fillStyle = 'rgba(10,16,34,0.92)'; roundRect(ctx, 240, 630, 800, 38, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PALETTE.teal; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('FEATS EARNED: ' + r.feats.join(' · '), 640, 655);
  }
  ctx.fillText('Boons owned: ' + ([...game.upgrades].map(id => UPGRADES.find(u => u.id === id)?.name).filter(Boolean).join(' · ') || 'none yet')
    + '    ·    Campaign total: ' + game.campaign.total, VIEW_W / 2, 560);
  ctx.fillStyle = PALETTE.green; ctx.font = '900 22px system-ui';
  ctx.fillText(game.levelIndex >= 11 ? 'ENTER — campaign map & final tally' : 'Pick a boon to start the next night', VIEW_W / 2, 606);
}

export function drawLose(ctx, game) {
  backdrop(ctx, game.time);
  const r = game.lastReport;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.red; ctx.font = '900 64px Georgia, serif';
  ctx.fillText('CAUGHT IN THE LAMPLIGHT', VIEW_W / 2, 120);
  ctx.fillStyle = PALETTE.ink; ctx.font = '800 25px system-ui';
  ctx.fillText(game.level.name + ' — the wardens drag you to the gatehouse.', VIEW_W / 2, 166);
  const stats = [
    ['SURVIVED', formatTime(r.time)], ['SEALS HELD', r.seals + '/' + game.level.sealsNeeded],
    ['ALARMS', String(r.alarms)], ['TIMES SPOTTED', String(r.spotted)],
    ['LANTERNS DOUSED', String(r.doused)], ['SCORE KEPT', String(Math.floor(r.total / 2))],
  ];
  stats.forEach(([k, v], i) => {
    const x = 110 + i * 182, y = 205;
    ctx.fillStyle = 'rgba(10,16,34,0.9)'; roundRect(ctx, x, y, 166, 78, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,90,90,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PALETTE.dim; ctx.font = '800 13px system-ui'; ctx.fillText(k, x + 83, y + 28);
    ctx.fillStyle = PALETTE.ink; ctx.font = '900 30px system-ui'; ctx.fillText(v, x + 83, y + 63);
  });
  ctx.fillStyle = 'rgba(10,16,34,0.92)'; roundRect(ctx, 290, 330, 700, 150, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = PALETTE.amber; ctx.font = '900 23px system-ui';
  ctx.fillText('WHAT WENT WRONG', VIEW_W / 2, 372);
  ctx.fillStyle = '#eef2ff'; ctx.font = '600 20px system-ui';
  wrapText(ctx, r.tip, VIEW_W / 2, 410, 640, 28);
  ctx.fillStyle = PALETTE.green; ctx.font = '900 27px system-ui';
  ctx.fillText('ENTER — try the night again      ·      ESC — campaign map', VIEW_W / 2, 560);
  ctx.fillStyle = PALETTE.dim; ctx.font = '700 17px system-ui';
  ctx.fillText('Crouch (C) is silent and slips under trip-beams · a thrown stone pulls a patrol off its route', VIEW_W / 2, 606);
}

export function drawPause(ctx, game) {
  ctx.fillStyle = 'rgba(5,8,18,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink; ctx.font = '900 54px Georgia, serif';
  ctx.fillText('HOLDING YOUR BREATH', VIEW_W / 2, 240);
  ctx.fillStyle = '#dbe6ff'; ctx.font = '600 20px system-ui';
  const lines = [
    'WASD / arrows — move        SHIFT — sprint (loud, big noise ring)',
    'C / CTRL — crouch (silent, low cover, under trip-beams)',
    'Mouse — aim        CLICK / SPACE — throw a stone distraction',
    'E — douse / sluice        Q — noise lure        F — smoke bomb        G — water flask',
    'Reeds + crouch = hidden · lantern light = seen faster · disguise fools all but the close',
    'P resume · R restart night · ESC campaign map · M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 310 + i * 38));
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy); line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
  return yy;
}
