// Deterministic staged screenshots (?shot=cover|campaign|win|disguise).
// Each pose is set by hand so the four frames prove different systems:
// dense mission / campaign map / win report + draft / disguise + trip-beams.
import { tileCenter, PALETTE } from './config.js';
import { UPGRADES } from './levels.js';
import { NoiseLure, SmokeCloud } from './gadgets.js';

function place(game, tx, ty) {
  const c = tileCenter(tx, ty);
  game.player.x = c.x; game.player.y = c.y;
  return c;
}
function poseGuard(game, index, tx, ty, angle, state, detect) {
  const g = game.guards[index];
  if (!g) return;
  const c = tileCenter(tx, ty);
  g.x = c.x; g.y = c.y; g.angle = angle; g.state = state; g.detect = detect || 0;
  g.intent = state === 'chase' ? 'sees you — break line of sight!'
    : state === 'suspicious' ? 'heard a stone…'
    : state === 'search' ? 'searching your last spot'
    : g.path.length === 1 ? 'sweeping the doorway' : 'on patrol';
}

export function applyShot(game, name) {
  game.fx.callouts = [];
  if (name === 'campaign') {
    game.campaign.unlocked = 8;
    game.campaign.cleared = [true,true,true,true,true,true,true,true,false,false,false,false];
    game.campaign.ranks = ['S','A','S','B','A','S','A','S','','','',''];
    game.levelIndex = 8;
    game.campaign.relics = 15; game.campaign.feats = ['ghost','silent','seals','relic1','lamps3','pick','lure','smoke','swift','sluice','untouched','tools'];
    game.difficultyIndex = 2;
    game.state = 'campaign';
    game.time = 12.4;
    return;
  }
  if (name === 'win') {
    game.startLevel(2);
    game.upgrades = new Set(['soles', 'cloak']);
    game.sealsTaken = 1; game.dousedCount = 3; game.stones = 2; game.relicsTaken = 2;
    game.gadgets = { lure: 1, smoke: 1, flask: 0 };
    game.levelTime = 96; game.alarmCount = 0; game.spottedCount = 0; game.everSeen = false;
    game.world.sluice.turned = true;
    game.campaign.total = 7410;
    game.draftChoices = [UPGRADES[4], UPGRADES[7], UPGRADES[8]];
    const rows = game.scoreRows(true);
    const total = rows.reduce((s, [, v]) => s + v, 0);
    game.gatesPicked = 2;
    const route = [];
    for (let i = 0; i <= 40; i++) {
      route.push({ x: 90 + i * 27, y: 240 + Math.sin(i * 0.55) * 150 + (i % 9) * 9 });
    }
    game.lastReport = {
      rows, total, ghost: true, time: 96, seals: 1, alarms: 0, spotted: 0,
      doused: 3, stonesLeft: 2, gatesPicked: 2, route, rank: 'S — GHOST', tip: '',
      relics: 2, difficulty: 'DAWN PATROL', feats: ['Ghost', 'Greedy Ghost', 'Bird Whisperer', 'Smoke Escape'],
    };
    game.state = 'win';
    game.fx.callouts = [];
    game.time = 8.2;
    return;
  }
  if (name === 'disguise') {
    // Night 5: disguised, crouched under a trip-beam, camera sweeping, seal ahead.
    game.startLevel(4);
    game.fx.callouts = [];
    game.upgrades = new Set(['soles', 'ears']);
    place(game, 16, 12);
    game.player.crouching = true;
    game.player.disguised = true;
    game.player.angle = -Math.PI / 2;
    game.player.hidden = true;
    game.sealsTaken = 1; game.stones = 3; game.dousedCount = 2;
    game.levelTime = 141; game.maxDetect = 0.46;
    poseGuard(game, 0, 12, 5, 0.5, 'patrol', 0);
    poseGuard(game, 1, 21, 13, Math.PI, 'suspicious', 0.52);
    poseGuard(game, 2, 28, 2, Math.PI, 'patrol', 0);
    poseGuard(game, 3, 18, 9, Math.PI / 2, 'search', 0.4);
    if (game.cameras[0]) { game.cameras[0].angle = Math.PI / 2 + 0.5; game.cameras[0].detect = 0.46; }
    if (game.cameras[1]) { game.cameras[1].angle = Math.PI - 0.4; }
    game.time = 21.7; // beams on at this phase
    game.smokes = [new SmokeCloud(game.player.x + 70, game.player.y - 30)];
    game.player.inSmoke = true;
    game.fx.callout(640, 150, 'DISGUISED + SMOKE + CROUCHED UNDER THE TRIP-BEAM', '#ffd97a', true);
    game.fx.ring(game.player.x, game.player.y, 46, 'rgba(45,212,191,0.7)');
    game.state = 'play';
    return;
  }
  // cover (default): Night 12 finale, the densest mid-mission moment — every system on screen.
  game.startLevel(11);
  game.fx.callouts = [];
  game.upgrades = new Set(['soles', 'cloak', 'ears']);
  place(game, 15, 6);
  game.player.crouching = true;
  game.player.angle = 0.4;
  game.player.hidden = true;
  game.player.terrain = 'reeds';
  game.sealsTaken = 2; game.stones = 3; game.dousedCount = 2; game.lives = 2;
  game.levelTime = 187; game.maxDetect = 0.68; game.alarmCount = 0;
  game.world.sluice.turned = false;
  poseGuard(game, 0, 10, 5, 0.25, 'suspicious', 0.68);          // captain, cone on the crates
  poseGuard(game, 1, 21, 13, Math.PI, 'patrol', 0);            // hound + handler
  poseGuard(game, 2, 13, 3, 0.9, 'patrol', 0);                 // lantern-bearer
  poseGuard(game, 3, 18, 9, -Math.PI / 2, 'search', 0.45);     // runner searching
  poseGuard(game, 4, 29, 6, Math.PI, 'patrol', 0);             // sentry
  poseGuard(game, 5, 27, 11, -Math.PI / 2, 'patrol', 0);       // warden
  poseGuard(game, 6, 5, 12, 0.6, 'suspicious', 0.4);           // second captain
  if (game.world.gates[0]) { game.world.gates[0].progress = 0.72; }
  game.gatesPicked = 1;
  game.player.wet = 6;
  for (let i = 0; i < 7; i++) {
    const c = tileCenter(9 + i, 7);
    game.footprints.prints.push({ x: c.x, y: c.y + (i % 2 ? 6 : -6), angle: 0, life: 13 - i, wet: true, side: i % 2 });
  }
  game.fx.callout(tileCenter(15, 5).x, tileCenter(15, 5).y - 52, 'lockpicking… ticks carry!', '#ffb454');
  if (game.cameras[0]) { game.cameras[0].angle = Math.PI / 2 - 0.55; game.cameras[0].detect = 0.3; }
  if (game.cameras[1]) { game.cameras[1].angle = -Math.PI / 2 + 0.6; }
  if (game.cameras[2]) { game.cameras[2].angle = Math.PI + 0.35; }
  // Footprints trailing in, a stone mid-flight pulling the captain's eye.
  for (let i = 0; i < 9; i++) {
    const c = tileCenter(7 + i, 6);
    game.footprints.prints.push({ x: c.x, y: c.y + (i % 2 ? 6 : -6), angle: 0, life: 8 - i * 0.5, side: i % 2 });
  }
  const stoneAt = tileCenter(12, 5);
  game.fx.ring(stoneAt.x, stoneAt.y, 90, 'rgba(245,196,81,0.65)');
  game.fx.callout(stoneAt.x + 150, stoneAt.y - 58, 'clink! stone distraction', PALETTE.gold);
  game.fx.callout(640, 122, 'NIGHT 12/12 · DAWN PATROL · 24 RELICS · 18 FEATS · GHOST UNSEEN', PALETTE.gold, true);
  game.difficultyIndex = 2;
  game.gadgets = { lure: 1, smoke: 1, flask: 2 };
  game.relicsTaken = 1;
  const lureAt = tileCenter(20, 10);
  const lure = new NoiseLure(lureAt.x, lureAt.y); lure.life = 4.2;
  game.lures = [lure];
  game.smokes = [new SmokeCloud(game.player.x + 96, game.player.y + 44)];
  game.fx.callout(lureAt.x, lureAt.y - 44, 'Q noise lure pulling the hound', PALETTE.gold);
  game.fx.callout(game.player.x + 150, game.player.y + 96, 'F smoke blinds the cones', '#dbe6ff');
  game.mouse = { x: tileCenter(19, 6).x, y: tileCenter(19, 6).y, inside: true };
  game.time = 33.3; // trip-beams on
  game.state = 'play';
}
