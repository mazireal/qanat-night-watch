// Qanat Night Watch — game loop, input, campaign flow and ghost scoring.
// 12 nights, 6 guard types, cameras, trip-beams and hounds: slip in unseen.
import { VIEW_W, VIEW_H, TUNING, PALETTE, clamp, dist, rankForScore, tileCenter } from './config.js';
import { LEVELS, UPGRADES } from './levels.js';
import { parseLevel, moveWithCollision, terrainAt, lightAt, nearestLantern, besideCover, nearestGate } from './world.js';
import { makeGuard, updateGuard, hearNoise, guardIntentText } from './guards.js';
import { Stone, makeCamera, updateCamera, makeLaser, updateLaser, Footprints, playerNoiseRadius } from './systems.js';
import { drawWorld, drawCone, drawGuard, drawPlayer, drawCamerasAndLasers, drawHud, drawAimLine, label } from './render.js';
import { drawTitle, drawCampaign, drawWin, drawLose, drawPause } from './screens.js';
import { Fx } from './fx.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { applyShot } from './shots.js';
import { DIFFICULTIES, NoiseLure, SmokeCloud, WaterFlask, makeRelics, drawRelic, earnedFeats } from './gadgets.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export class Game {
  constructor() {
    this.state = 'title';
    this.time = 0;
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.upgrades = new Set();
    this.campaign = { unlocked: 0, cleared: Array(12).fill(false), ranks: Array(12).fill(''),
      total: 0, bestTotal: 0, ghosts: 0, relics: 0, feats: [] };
    this.difficultyIndex = 1; // WATCHFUL; T cycles QUIET / WATCHFUL / DAWN PATROL
    try {
      const saved = JSON.parse(localStorage.getItem('qanat-night-watch') || 'null');
      if (saved) this.campaign = { ...this.campaign, ...saved };
    } catch (e) { /* private mode: campaign just does not persist */ }
    this.keys = new Set();
    this.mouse = { x: VIEW_W / 2, y: VIEW_H / 2, inside: false };
    this.fx = new Fx();
    this.draftChoices = [];
    this.lastReport = null;
    this.shotMode = new URLSearchParams(location.search).get('shot');
    this.startLevel(0);
    this.state = 'title';
    if (this.shotMode) applyShot(this, this.shotMode);
  }

  saveCampaign() {
    try { localStorage.setItem('qanat-night-watch', JSON.stringify(this.campaign)); } catch (e) { /* ignore */ }
  }

  difficulty() { return DIFFICULTIES[this.difficultyIndex]; }

  startLevel(index) {
    this.levelIndex = clamp(index, 0, LEVELS.length - 1);
    this.level = LEVELS[this.levelIndex];
    this.world = parseLevel(this.level);
    const diff = this.difficulty();
    this.guards = this.level.guards.map((spec, i) => {
      const g = makeGuard(spec, i);
      g.speedMul = diff.speedMul;
      return g;
    });
    this.cameras = this.level.cameras.map((spec, i) => makeCamera(spec, i));
    this.lasers = this.level.lasers.map((spec, i) => makeLaser(spec, i));
    this.player = {
      x: this.world.start.x, y: this.world.start.y, r: TUNING.playerRadius, angle: 0,
      crouching: false, sprinting: false, moving: false, disguised: false,
      terrain: 'stone', hidden: false, invulnerable: 0, stepTimer: 0,
      detectMul: diff.detectMul, inSmoke: false,
    };
    this.stones = TUNING.startStones + (this.upgrades.has('pockets') ? 2 : 0);
    this.thrownStones = [];
    // Gadget kit: 2 lures, 2 smoke, 2 flasks every night (+1 each with pockets).
    const kitBonus = this.upgrades.has('pockets') ? 1 : 0;
    this.gadgets = { lure: 2 + kitBonus, smoke: 2 + kitBonus, flask: 2 + kitBonus };
    this.lures = []; this.smokes = []; this.flasks = [];
    this.luresUsed = 0; this.smokeUsed = 0; this.flasksUsed = 0;
    this.flasksDoused = 0; this.guardsLured = 0;
    this.relics = makeRelics(this.levelIndex);
    this.relicsTaken = 0;
    this.footprints = new Footprints();
    this.lives = Math.max(0, 2 + (this.upgrades.has('wind') ? 1 : 0) + diff.livesDelta);
    this.levelTime = 0;
    this.sealsTaken = 0;
    this.alarmCount = 0;
    this.spottedCount = 0;
    this.dousedCount = 0;
    this.everSeen = false;
    this.maxDetect = 0;
    this.noiseTimer = 0;
    this.heartbeatTimer = 0;
    this.objectiveDone = false;
    this.gatesPicked = 0;
    this.patrolShifted = false;
    this.routeTrail = [];
    this.routeTimer = 0;
    this.player.wet = 0;
    this.state = 'play';
    this.fx.callout(VIEW_W / 2, 150, this.level.name.toUpperCase(), PALETTE.gold, true);
    this.fx.callout(VIEW_W / 2, 196, this.level.objective, '#dbe6ff', false);
  }

  liveScore() {
    const rows = this.scoreRows(false);
    return Math.max(0, rows.reduce((sum, [, v]) => sum + v, 0));
  }
  scoreRows(finished) {
    const ghostBonus = Math.round(800 * (this.upgrades.has('thread') ? 1.5 : 1));
    const rows = [
      ['Night survived', 600],
      ['Brass seals × ' + this.sealsTaken, this.sealsTaken * 250],
    ];
    if (this.world.sluice) rows.push(['Sluice wheel turned', this.world.sluice.turned ? 450 : 0]);
    rows.push(['Ghost — never seen', !this.everSeen ? ghostBonus : 0]);
    rows.push(['No alarm raised', this.alarmCount === 0 ? 400 : -this.alarmCount * 150]);
    rows.push(['Lanterns doused × ' + this.dousedCount,
      this.dousedCount * (this.upgrades.has('oil') ? 150 : 50)]);
    if ((this.world.gates || []).length) {
      rows.push(['Iron gates lockpicked × ' + this.gatesPicked, this.gatesPicked * 200]);
    }
    rows.push(['No-kill — every guard unharmed', 300]);
    rows.push(['Relics × ' + this.relicsTaken + '/2', this.relicsTaken * 400]);
    rows.push(['Gadgets unspent × ' + (this.gadgets.lure + this.gadgets.smoke + this.gadgets.flask),
      (this.gadgets.lure + this.gadgets.smoke + this.gadgets.flask) * 30]);
    rows.push(['Stones unspent × ' + this.stones, this.stones * 25]);
    if (finished) rows.push(['Swift exit bonus', Math.max(0, 500 - Math.floor(this.levelTime) * 4)]);
    rows.push(['Times spotted × ' + this.spottedCount, -this.spottedCount * 120]);
    const diff = this.difficulty();
    if (diff.scoreMul !== 1) {
      const base = rows.reduce((s, [, v]) => s + v, 0);
      rows.push([diff.name + ' difficulty ×' + diff.scoreMul,
        Math.round(base * (diff.scoreMul - 1))]);
    }
    return rows;
  }

  finishLevel(won) {
    this.fx.callouts = [];
    const rows = this.scoreRows(won);
    const total = Math.max(0, rows.reduce((sum, [, v]) => sum + v, 0));
    const ghost = won && !this.everSeen && this.alarmCount === 0;
    const feats = won ? earnedFeats(this) : [];
    this.lastReport = {
      rows, total, ghost, time: this.levelTime, seals: this.sealsTaken,
      alarms: this.alarmCount, spotted: this.spottedCount, doused: this.dousedCount,
      gatesPicked: this.gatesPicked, route: this.routeTrail.slice(),
      relics: this.relicsTaken, feats: feats.map(f => f.name),
      difficulty: this.difficulty().name,
      gadgetsUsed: this.luresUsed + this.smokeUsed + this.flasksUsed,
      stonesLeft: this.stones, rank: rankForScore(total, this.level.par),
      tip: this.loseTip(),
    };
    if (won) {
      this.campaign.relics = (this.campaign.relics || 0) + this.relicsTaken;
      const known = new Set(this.campaign.feats || []);
      for (const f of feats) known.add(f.id);
      this.campaign.feats = [...known];
      this.campaign.cleared[this.levelIndex] = true;
      this.campaign.ranks[this.levelIndex] = this.lastReport.rank.split(' ')[0];
      this.campaign.unlocked = Math.max(this.campaign.unlocked, Math.min(11, this.levelIndex + 1));
      this.campaign.total += total;
      this.campaign.bestTotal = Math.max(this.campaign.bestTotal, this.campaign.total);
      if (ghost) this.campaign.ghosts = this.campaign.cleared.filter((c, i) => c && this.campaign.ranks[i] === 'S').length;
      this.saveCampaign();
      const offset = (this.levelIndex * 3 + this.spottedCount) % UPGRADES.length;
      this.draftChoices = [0, 1, 2].map(i => UPGRADES[(offset + i * 3) % UPGRADES.length]);
      this.state = 'win';
      sfx.win();
      this.fx.burst(this.player.x, this.player.y, PALETTE.gold, 42, 190, 1.1, 3.4);
    } else {
      this.state = 'lose';
      sfx.lose();
    }
  }
  loseTip() {
    if (this.alarmCount >= 2) return 'Alarms chain: a camera or trip-beam calls every guard to you. Crouch under beams, time the camera sweep, and break line of sight until SEARCHING ends.';
    if (this.spottedCount >= 3) return 'You were seen in the open. Lantern light fills detection twice as fast — douse lanterns with E, hug crate cover crouched, and cross cones behind the guard.';
    if (this.level.guards.some(g => g.type === 'hound')) return 'The hound followed your dust footprints. Crouch on stone to leave no prints, and throw a stone to pull the handler off your trail.';
    return 'Patience wins: learn each patrol, throw a stone (click) to pull a guard off route, then walk — never sprint — through the gap.';
  }

  pickDraft(index) {
    const up = this.draftChoices[index];
    if (!up) return;
    if (this.upgrades.has(up.id)) this.campaign.total += 250;
    else this.upgrades.add(up.id);
    if (up.id === 'pockets') this.stones += 3;
    sfx.draft();
    if (this.levelIndex >= 11) { this.state = 'campaign'; return; }
    this.startLevel(this.levelIndex + 1);
  }

  raiseAlarm(x, y, why) {
    this.alarmCount++;
    this.everSeen = true;
    sfx.alarm();
    this.fx.addShake(7); this.fx.addFlash('255,70,70');
    this.fx.callout(x, y - 46, '⚠ ALARM — ' + why, PALETTE.red, true);
    for (const g of this.guards) {
      g.investigate = { x, y, kind: 'alarm' };
      if (g.state !== 'chase') g.state = 'suspicious';
      g.detect = Math.max(g.detect, 0.6);
    }
    // First alarm rewrites the watch: patrols reverse and quicken all night.
    if (!this.patrolShifted) {
      this.patrolShifted = true;
      for (const g of this.guards) {
        if (g.path && g.path.length > 1) g.path = [...g.path].reverse();
        g.speedMul = (g.speedMul || 1) * 1.18;
      }
      this.fx.callout(VIEW_W / 2, 210,
        this.upgrades.has('map') ? 'PATROLS SHIFT — routes reversed (your map warned you)'
          : 'PATROLS SHIFT — every route reversed, watch quickens', PALETTE.amber, true);
    }
  }

  guardEvents() {
    return {
      onSuspicious: g => { sfx.suspicious(); this.fx.callout(g.x, g.y - 62, '?', PALETTE.amber); },
      onChase: g => {
        this.spottedCount++; this.everSeen = true;
        sfx.alarm(); this.fx.addShake(5);
        this.fx.callout(g.x, g.y - 66, '! SPOTTED', PALETTE.red, true);
      },
      onFirstAlert: () => {},
      onLost: g => this.fx.callout(g.x, g.y - 62, 'lost you… searching', PALETTE.amber),
      onCaptainAlarm: g => this.raiseAlarm(this.player.x, this.player.y, 'the captain calls the watch'),
      onGuardStep: g => {
        const d = dist(g.x, g.y, this.player.x, this.player.y);
        if (d < 340) sfx.guardStep(0.07 * (1 - d / 340));
        if (this.upgrades.has('ears') || d < 190) this.fx.ring(g.x, g.y, 30, 'rgba(255,217,122,0.35)');
      },
    };
  }

  throwStone() {
    if (this.state !== 'play' || this.stones <= 0) return;
    this.stones--;
    const a = Math.atan2(this.mouse.y - this.player.y, this.mouse.x - this.player.x);
    this.thrownStones.push(new Stone(this.player.x, this.player.y, a));
    sfx.throwStone();
  }

  useLure() {
    if (this.state !== 'play' || this.gadgets.lure <= 0) return;
    this.gadgets.lure--; this.luresUsed++;
    const d = Math.min(dist(this.player.x, this.player.y, this.mouse.x, this.mouse.y), 300);
    const a = Math.atan2(this.mouse.y - this.player.y, this.mouse.x - this.player.x);
    const lure = new NoiseLure(this.player.x + Math.cos(a) * d, this.player.y + Math.sin(a) * d);
    this.lures.push(lure);
    sfx.throwStone();
    this.fx.callout(lure.x, lure.y - 34, 'wind-up bird ticking…', PALETTE.gold);
  }
  useSmoke() {
    if (this.state !== 'play' || this.gadgets.smoke <= 0) return;
    this.gadgets.smoke--; this.smokeUsed++;
    this.smokes.push(new SmokeCloud(this.player.x, this.player.y));
    sfx.douse();
    this.fx.callout(this.player.x, this.player.y - 48, 'SMOKE — cones cannot find you', '#dbe6ff', true);
    for (const g of this.guards) {
      if (dist(g.x, g.y, this.player.x, this.player.y) < 150) g.detect = Math.min(g.detect, 0.3);
    }
  }
  useFlask() {
    if (this.state !== 'play' || this.gadgets.flask <= 0) return;
    this.gadgets.flask--; this.flasksUsed++;
    const a = Math.atan2(this.mouse.y - this.player.y, this.mouse.x - this.player.x);
    this.flasks.push(new WaterFlask(this.player.x, this.player.y, a));
    sfx.throwStone();
  }

  update(dt) {
    this.time += dt;
    this.fx.update(dt);
    if (this.state !== 'play') return;
    this.levelTime += dt;
    const p = this.player;
    p.invulnerable = Math.max(0, p.invulnerable - dt);

    // --- movement: crouch is silent and low, sprint is fast and loud ---
    const left = this.keys.has('a') || this.keys.has('arrowleft');
    const right = this.keys.has('d') || this.keys.has('arrowright');
    const up = this.keys.has('w') || this.keys.has('arrowup');
    const down = this.keys.has('s') || this.keys.has('arrowdown');
    let dx = (right ? 1 : 0) - (left ? 1 : 0);
    let dy = (down ? 1 : 0) - (up ? 1 : 0);
    p.crouching = this.keys.has('c') || this.keys.has('control');
    p.sprinting = (this.keys.has('shift')) && !p.crouching;
    p.moving = dx !== 0 || dy !== 0;
    p.terrain = terrainAt(this.world, p.x, p.y);
    if (p.moving) {
      const len = Math.hypot(dx, dy); dx /= len; dy /= len;
      let speed = p.crouching ? TUNING.crouchSpeed : p.sprinting ? TUNING.sprintSpeed : TUNING.playerSpeed;
      if (this.upgrades.has('swift')) speed *= p.crouching ? 1.22 : 1.16;
      if (p.terrain === 'water') speed *= 0.62;
      if (p.terrain === 'reeds') speed *= 0.8;
      p.angle = Math.atan2(dy, dx);
      moveWithCollision(this.world, p, dx * speed * dt, dy * speed * dt);
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = p.sprinting ? 0.24 : 0.36;
        if (p.terrain === 'water') { sfx.splash(); this.fx.splash(p.x, p.y + 8); }
        else if (!p.crouching) { sfx.step(false); this.fx.dust(p.x, p.y + 10, 3); }
      }
    }
    // Canal water soaks your wraps: wet tracks betray you to hounds.
    if (p.terrain === 'water') p.wet = this.upgrades.has('dry') ? 3 : 9;
    else p.wet = Math.max(0, (p.wet || 0) - dt);
    this.routeTimer -= dt;
    if (this.routeTimer <= 0) {
      this.routeTimer = 0.4;
      this.routeTrail.push({ x: p.x, y: p.y });
      if (this.routeTrail.length > 900) this.routeTrail.shift();
    }
    const light = lightAt(this.world, p.x, p.y, this.guards);
    p.hidden = (p.crouching && p.terrain === 'reeds')
      || (p.crouching && light < 0.34)
      || (p.crouching && besideCover(this.world, p.x, p.y) && light < 0.55);

    // --- noise: guards investigate what they hear ---
    this.noiseTimer -= dt;
    const noise = playerNoiseRadius(p, this.upgrades);
    if (noise > 0 && this.noiseTimer <= 0) {
      this.noiseTimer = 0.45;
      this.fx.ring(p.x, p.y, noise, p.sprinting ? 'rgba(255,150,80,0.5)' : 'rgba(238,242,255,0.35)');
      for (const g of this.guards) hearNoise(g, p.x, p.y, noise, p.terrain === 'water' ? 'splash' : 'steps');
    }

    // --- interact: douse lanterns, hold the sluice wheel ---
    const interact = this.keys.has('e');
    const lantern = nearestLantern(this.world, p.x, p.y, this.upgrades.has('oil') ? 118 : 62);
    if (interact && lantern) {
      lantern.lit = false; this.dousedCount++;
      sfx.douse(); this.fx.burst(lantern.x, lantern.y, '#9fb4dd', 16, 60, 0.8, 3);
      this.fx.callout(lantern.x, lantern.y - 34, 'lantern doused — shadow is safe', '#9fd0ff');
    }
    // Lockpicking: hold E at an iron gate. Picks tick — guards can hear.
    const gate = nearestGate(this.world, p.x, p.y, 66);
    if (gate) {
      if (interact) {
        gate.progress += dt / (this.upgrades.has('pick') ? 1.1 : 2.2);
        gate.tick -= dt;
        if (gate.tick <= 0) {
          gate.tick = 0.55;
          sfx.step(false);
          this.fx.ring(gate.x, gate.y, this.upgrades.has('pick') ? 55 : 110, 'rgba(255,180,84,0.55)');
          for (const g of this.guards) {
            hearNoise(g, gate.x, gate.y, this.upgrades.has('pick') ? 55 : 110, 'lockpick ticks');
          }
        }
        if (gate.progress >= 1) {
          gate.open = true; this.gatesPicked++;
          sfx.sluice(); this.fx.burst(gate.x, gate.y, PALETTE.gold, 22, 110, 0.8, 3);
          this.fx.callout(gate.x, gate.y - 44, 'GATE PICKED OPEN +200', PALETTE.gold, true);
        }
      } else {
        gate.progress = Math.max(0, gate.progress - dt * 0.3);
      }
    }
    const sluice = this.world.sluice;
    if (sluice && !sluice.turned) {
      if (interact && dist(p.x, p.y, sluice.x, sluice.y) < 64) {
        sluice.progress += dt / TUNING.sluiceHoldSeconds;
        if (Math.random() < 0.35) this.fx.splash(sluice.x, sluice.y + 14);
        if (sluice.progress >= 1) {
          sluice.turned = true; sfx.sluice(); this.fx.addShake(4);
          this.fx.callout(sluice.x, sluice.y - 52, 'SLUICE OPEN — water runs!', PALETTE.teal, true);
          for (const g of this.guards) hearNoise(g, sluice.x, sluice.y, 300, 'sluice');
        }
      } else {
        sluice.progress = Math.max(0, sluice.progress - dt * 0.25);
      }
    }

    // --- pickups ---
    for (const seal of this.world.seals) {
      if (!seal.taken && dist(p.x, p.y, seal.x, seal.y) < 30) {
        seal.taken = true; this.sealsTaken++;
        sfx.seal(); this.fx.sparks(seal.x, seal.y);
        this.fx.callout(seal.x, seal.y - 40, 'BRASS SEAL ' + this.sealsTaken + '/' + this.level.sealsNeeded, PALETTE.gold, true);
      }
    }
    for (const relic of this.relics) {
      if (!relic.taken && dist(p.x, p.y, relic.x, relic.y) < 30) {
        relic.taken = true; this.relicsTaken++;
        sfx.seal(); this.fx.sparks(relic.x, relic.y);
        this.fx.callout(relic.x, relic.y - 42,
          'RELIC ' + this.relicsTaken + '/2 — ' + relic.name + ' +400', PALETTE.teal, true);
      }
    }
    if (this.world.disguise && !this.world.disguise.taken
        && dist(p.x, p.y, this.world.disguise.x, this.world.disguise.y) < 32) {
      this.world.disguise.taken = true; p.disguised = true;
      sfx.disguise();
      this.fx.callout(p.x, p.y - 48, 'DISGUISED as a warden — keep your distance', '#ffd97a', true);
    }
    for (const pile of this.world.stonePiles) {
      if (!pile.taken && dist(p.x, p.y, pile.x, pile.y) < 32) {
        pile.taken = true; this.stones += 3;
        sfx.pickup();
        this.fx.callout(pile.x, pile.y - 36, '+3 stones', '#cfe0ff');
      }
    }

    // --- gadgets: lure ticks pull patrols, smoke blinds, flasks douse ---
    for (const lure of this.lures) {
      const before = lure.lured;
      lure.update(dt, this.guards, {
        onLureTick: l => { sfx.step(false); this.fx.ring(l.x, l.y, 90, 'rgba(245,196,81,0.55)'); },
        onLureChirp: l => {
          sfx.seal(); this.fx.ring(l.x, l.y, 170, 'rgba(245,196,81,0.8)');
          this.fx.callout(l.x, l.y - 40, 'CHIRP! every ear turns', PALETTE.gold, true);
        },
      });
      this.guardsLured += lure.lured - before;
    }
    this.lures = this.lures.filter(l => !l.done);
    this.smokes = this.smokes.filter(c => c.update(dt));
    p.inSmoke = this.smokes.some(c => c.hides(p.x, p.y));
    if (p.inSmoke) p.hidden = true;
    for (const flask of this.flasks) {
      flask.update(dt, this.world, {
        onFlaskSplash: (f, doused) => {
          this.flasksDoused += doused; this.dousedCount += doused;
          sfx.splash(); this.fx.splash(f.x, f.y);
          this.fx.ring(f.x, f.y, 138, 'rgba(87,182,217,0.6)');
          this.fx.callout(f.x, f.y - 42,
            doused ? 'FLASK — ' + doused + ' lantern(s) doused' : 'flask splashes, no lantern near',
            '#9fd0ff', doused > 0);
          for (const g of this.guards) hearNoise(g, f.x, f.y, 120, 'splash');
        },
      });
    }
    this.flasks = this.flasks.filter(f => !f.done || f.age < 1);

    // --- systems + guards ---
    const events = this.guardEvents();
    for (const stone of this.thrownStones) {
      stone.update(dt, this.world, this.guards, {
        onStoneLand: s => {
          sfx.stoneLand(); this.fx.ring(s.x, s.y, 120, 'rgba(245,196,81,0.6)');
          this.fx.callout(s.x, s.y - 30, 'clink!', PALETTE.gold);
        },
      });
    }
    this.thrownStones = this.thrownStones.filter(s => !s.landed || s.age < 2.5);
    for (const cam of this.cameras) {
      updateCamera(cam, dt, p, this.world, {
        onCameraAlarm: c => this.raiseAlarm(p.x, p.y, 'camera spotted you'),
      });
    }
    for (const laser of this.lasers) {
      updateLaser(laser, dt, this.time, p, {
        onLaserTrip: () => { sfx.laser(); this.raiseAlarm(p.x, p.y, 'trip-beam broken'); },
      });
    }
    this.footprints.update(dt, p, this.guards, {
      onScent: g => this.fx.callout(g.x, g.y - 62, 'the hound smells your prints!', '#e3c8ff'),
    });
    this.maxDetect = 0;
    for (const g of this.guards) {
      updateGuard(g, dt, { player: p, world: this.world, guards: this.guards, upgrades: this.upgrades, events });
      g.intent = guardIntentText(g);
      this.maxDetect = Math.max(this.maxDetect, g.detect);
      if (g.state === 'chase' && p.invulnerable <= 0 && dist(g.x, g.y, p.x, p.y) < TUNING.catchRadius) {
        this.caught(g);
        if (this.state !== 'play') return;
      }
    }
    for (const cam of this.cameras) this.maxDetect = Math.max(this.maxDetect, cam.detect);
    if (this.maxDetect > 0.55) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) { this.heartbeatTimer = 0.85 - this.maxDetect * 0.4; sfx.heartbeat(this.maxDetect); }
    }

    this.objectiveDone = this.sealsTaken >= this.level.sealsNeeded
      && (!this.world.sluice || this.world.sluice.turned);
    const exit = this.world.exit;
    if (dist(p.x, p.y, exit.x, exit.y) < 34) {
      if (this.objectiveDone) { this.finishLevel(true); return; }
      if (!this.exitWarned || this.time - this.exitWarned > 3) {
        this.exitWarned = this.time;
        const missing = [];
        if (this.sealsTaken < this.level.sealsNeeded) missing.push((this.level.sealsNeeded - this.sealsTaken) + ' seal(s)');
        if (this.world.sluice && !this.world.sluice.turned) missing.push('the sluice wheel');
        this.fx.callout(exit.x - 60, exit.y - 52, 'Locked — still need ' + missing.join(' + '), PALETTE.amber);
      }
    }
  }

  caught(guard) {
    this.lives--;
    sfx.caught(); this.fx.addShake(12); this.fx.addFlash('255,60,60');
    this.fx.burst(this.player.x, this.player.y, PALETTE.red, 30, 170, 0.9, 3.2);
    if (this.lives < 0) { this.finishLevel(false); return; }
    this.fx.callout(VIEW_W / 2, 170, 'CAUGHT! ' + (this.lives + 1) + ' chance(s) left — back to the shadows', PALETTE.red, true);
    this.player.x = this.world.start.x; this.player.y = this.world.start.y;
    this.player.invulnerable = 2.5;
    for (const g of this.guards) {
      g.state = 'return'; g.detect = Math.min(g.detect, 0.3); g.investigate = null; g.calledAlarm = false;
    }
  }

  render() {
    ctx.save();
    const shake = this.fx.shakeOffset(this.time);
    ctx.translate(shake.x, shake.y);
    if (this.state === 'title') drawTitle(ctx, this);
    else if (this.state === 'campaign') drawCampaign(ctx, this);
    else if (this.state === 'win') drawWin(ctx, this);
    else if (this.state === 'lose') drawLose(ctx, this);
    else {
      drawWorld(ctx, this);
      this.footprints.draw(ctx);
      for (const g of this.guards) {
        const fill = g.state === 'chase' ? PALETTE.coneChase
          : g.detect > 0.38 ? PALETTE.coneWarn : PALETTE.coneCalm;
        drawCone(ctx, this.world, g.x, g.y, g.angle, g.fov, g.cone, fill,
          g.state === 'chase' ? 'rgba(255,90,90,0.8)' : 'rgba(245,196,81,0.55)');
      }
      drawCamerasAndLasers(ctx, this);
      for (const relic of this.relics) drawRelic(ctx, relic, this.time);
      for (const lure of this.lures) lure.draw(ctx, this.time);
      for (const flask of this.flasks) flask.draw(ctx);
      for (const s of this.thrownStones) {
        ctx.fillStyle = '#dbe6ff'; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill();
      }
      for (const g of this.guards) drawGuard(ctx, g, this.time, this.upgrades.has('ears') || g.state !== 'patrol');
      drawPlayer(ctx, this.player, this.time);
      for (const cloud of this.smokes) cloud.draw(ctx, this.time);
      drawAimLine(ctx, this);
      // Context prompt, always where the action is.
      const p = this.player;
      const lantern = nearestLantern(this.world, p.x, p.y, this.upgrades.has('oil') ? 118 : 62);
      if (lantern) label(ctx, lantern.x, lantern.y - 34, 'E — douse lantern', '#ffd97a');
      if (this.state === 'pause') drawPause(ctx, this);
      drawHud(ctx, this);
      if (this.player.invulnerable > 0 && this.state === 'play') {
        ctx.fillStyle = 'rgba(126,231,135,0.9)'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('…slipping back into shadow…', VIEW_W / 2, 112);
      }
    }
    this.fx.draw(ctx);
    if (this.fx.flash > 0) {
      ctx.fillStyle = 'rgba(' + this.fx.flashColor + ',' + (this.fx.flash * 0.35) + ')';
      ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    }
    ctx.restore();
    if (this.shotMode) window.__shotReady = true;
  }

  onKey(key, down) {
    if (down) ensureAudio();
    const k = key.toLowerCase();
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (!down) return;
    if (k === 'm') { const muted = toggleMute(); this.fx.callout(VIEW_W / 2, 120, muted ? 'sound off' : 'sound on', '#dbe6ff'); return; }
    if (k === 't' && (this.state === 'title' || this.state === 'campaign')) {
      this.difficultyIndex = (this.difficultyIndex + 1) % DIFFICULTIES.length;
      sfx.ui();
      this.fx.callout(VIEW_W / 2, 150, 'DIFFICULTY — ' + this.difficulty().name, PALETTE.gold, true);
      return;
    }
    if (this.state === 'title' && (k === 'enter' || k === ' ')) { this.state = 'campaign'; sfx.ui(); return; }
    if (this.state === 'campaign') {
      if (k === 'enter' || k === ' ') { this.startLevel(this.levelIndex); return; }
      if (k === 'arrowright' || k === 'd') this.levelIndex = clamp(this.levelIndex + 1, 0, this.campaign.unlocked);
      if (k === 'arrowleft' || k === 'a') this.levelIndex = clamp(this.levelIndex - 1, 0, this.campaign.unlocked);
      return;
    }
    if (this.state === 'win') {
      if (['1', '2', '3'].includes(k)) this.pickDraft(Number(k) - 1);
      else if (k === 'enter' && this.levelIndex >= 11) this.state = 'campaign';
      return;
    }
    if (this.state === 'lose') {
      if (k === 'enter') this.startLevel(this.levelIndex);
      if (k === 'escape') this.state = 'campaign';
      return;
    }
    if (this.state === 'play' || this.state === 'pause') {
      if (k === 'p' || k === 'escape' && this.state === 'pause') { this.state = this.state === 'pause' ? 'play' : 'pause'; return; }
      if (k === 'escape') { this.state = 'campaign'; return; }
      if (k === 'r') { this.startLevel(this.levelIndex); return; }
      if (k === ' ' && this.state === 'play') this.throwStone();
      if (k === 'q' && this.state === 'play') this.useLure();
      if (k === 'f' && this.state === 'play') this.useSmoke();
      if (k === 'g' && this.state === 'play') this.useFlask();
    }
  }
  onClick(x, y) {
    ensureAudio();
    if (this.state === 'title') { this.state = 'campaign'; return; }
    if (this.state === 'campaign') {
      this.startLevel(this.levelIndex);
      return;
    }
    if (this.state === 'win') {
      for (let i = 0; i < 3; i++) {
        const cx = 660 + i * 185;
        if (x >= cx && x <= cx + 172 && y >= 292 && y <= 488) { this.pickDraft(i); return; }
      }
      return;
    }
    if (this.state === 'lose') { this.startLevel(this.levelIndex); return; }
    if (this.state === 'play') this.throwStone();
  }
}

const game = new Game();
window.__game = game;

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW_W / rect.width,
    y: (event.clientY - rect.top) * VIEW_H / rect.height,
  };
}
window.addEventListener('keydown', e => {
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
  if (!e.repeat) game.onKey(e.key, true);
  else game.keys.add(e.key.toLowerCase());
});
window.addEventListener('keyup', e => game.onKey(e.key, false));
canvas.addEventListener('mousemove', e => { const p = canvasPos(e); game.mouse = { ...p, inside: true }; });
canvas.addEventListener('mouseleave', () => { game.mouse.inside = false; });
canvas.addEventListener('click', e => { const p = canvasPos(e); game.mouse = { ...p, inside: true }; game.onClick(p.x, p.y); });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Staged screenshots stay frozen at their posed moment.
  if (!game.shotMode) game.update(dt);
  else { game.time += dt * 0.12; game.fx.update(dt * 0.12); }
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export { tileCenter };
