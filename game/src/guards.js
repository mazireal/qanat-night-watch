// Guard brains: patrol routes you can learn, a detection meter that gives you a
// chance to recover, and telegraphed states — patrol / suspicious / chase / search.
import { GUARD_TYPES, TUNING, tileCenter, dist, angleTo, angleDiff, clamp } from './config.js';
import { hasLineOfSight, moveWithCollision, lightAt } from './world.js';

export function makeGuard(spec, index) {
  const t = GUARD_TYPES[spec.type];
  const path = spec.path.map(([tx, ty]) => tileCenter(tx, ty));
  const start = path[0];
  return {
    id: index, type: spec.type, label: t.label, color: t.color,
    x: start.x, y: start.y, r: 14, angle: spec.face ?? 0, homeAngle: spec.face ?? 0,
    path, waypoint: path.length > 1 ? 1 : 0, wait: 0,
    state: 'patrol', detect: 0, lastSeen: null, loseTimer: 0,
    investigate: null, searchTimer: 0, sweepPhase: index * 1.7,
    stepTimer: Math.random() * 0.4, bobPhase: index * 2.3, alertedOnce: false,
    cone: t.cone, fov: t.fov, speed: t.speed, speedMul: 1, hear: t.hear,
  };
}

// How visible is the player to this guard right now? 0 = unseen, 1 = point blank.
export function visibilityOf(guard, player, world, guards, upgrades) {
  const d = dist(guard.x, guard.y, player.x, player.y);
  if (player.inSmoke && d > 44) return 0; // smoke swallows the silhouette
  let range = guard.cone;
  if (player.crouching) range *= 0.78;
  if (player.disguised && !upgrades.has('mask')) range *= 0.34;
  if (player.disguised && upgrades.has('mask')) range *= 0.16;
  if (d > range) return 0;
  const toPlayer = angleTo(guard.x, guard.y, player.x, player.y);
  const inCone = Math.abs(angleDiff(toPlayer, guard.angle)) < guard.fov / 2;
  const peripheral = d < 52 && Math.abs(angleDiff(toPlayer, guard.angle)) < guard.fov * 0.85;
  if (!inCone && !peripheral) return 0;
  if (!hasLineOfSight(world, guard.x, guard.y, player.x, player.y, player.crouching)) return 0;
  if (player.terrain === 'reeds' && player.crouching && d > 86) return 0;
  if (player.hidden && d > 120) return 0; // crouched in shadow behind cover
  const light = lightAt(world, player.x, player.y, guards);
  let v = (1 - d / range) * (0.35 + light * 0.95);
  if (player.crouching) v *= 0.62;
  if (player.sprinting) v *= 1.35;
  if (player.disguised) v *= d < 64 ? 0.85 : 0.18;
  return clamp(v, 0, 1.4);
}

export function hearNoise(guard, x, y, radius, kind) {
  const d = dist(guard.x, guard.y, x, y);
  if (d > radius * guard.hear || guard.state === 'chase') return false;
  guard.investigate = { x, y, kind };
  if (guard.state === 'patrol' || guard.state === 'return') guard.state = 'suspicious';
  guard.detect = Math.max(guard.detect, kind === 'stone' ? 0.32 : 0.45);
  return true;
}

function turnToward(guard, targetAngle, dt, rate) {
  const diff = angleDiff(targetAngle, guard.angle);
  const step = clamp(diff, -rate * dt, rate * dt);
  guard.angle += step;
  return Math.abs(diff) < 0.08;
}
function walkToward(guard, world, tx, ty, speed, dt) {
  const d = dist(guard.x, guard.y, tx, ty);
  if (d < 6) return true;
  const a = angleTo(guard.x, guard.y, tx, ty);
  turnToward(guard, a, dt, 4.2);
  const vx = Math.cos(guard.angle) * speed * dt;
  const vy = Math.sin(guard.angle) * speed * dt;
  const beforeX = guard.x, beforeY = guard.y;
  moveWithCollision(world, guard, vx, vy);
  // Slide along walls on a blocked patrol leg instead of freezing forever.
  if (Math.abs(guard.x - beforeX) < 0.05 && Math.abs(guard.y - beforeY) < 0.05) {
    moveWithCollision(world, guard, -vy * 0.8, vx * 0.8);
  }
  return d < 16;
}

export function updateGuard(guard, dt, ctx) {
  const { player, world, guards, upgrades, events } = ctx;
  const vis = visibilityOf(guard, player, world, guards, upgrades);
  const fillRate = TUNING.detectFill * (upgrades.has('cloak') ? 0.65 : 1) * (player.detectMul || 1);
  if (vis > 0) {
    guard.detect = clamp(guard.detect + vis * fillRate * dt, 0, 1);
    guard.lastSeen = { x: player.x, y: player.y };
    guard.loseTimer = 0;
  } else {
    guard.detect = clamp(guard.detect - TUNING.detectDecay * dt, 0, 1);
    guard.loseTimer += dt;
  }

  if (guard.detect >= 1 && guard.state !== 'chase') {
    guard.state = 'chase';
    if (!guard.alertedOnce) { guard.alertedOnce = true; events.onFirstAlert(guard); }
    events.onChase(guard);
  } else if (guard.state === 'chase' && guard.loseTimer > TUNING.chaseLoseTime) {
    guard.state = 'search';
    guard.searchTimer = 4.5;
    guard.detect = 0.55;
    events.onLost(guard);
  } else if (guard.detect > 0.38 && guard.state === 'patrol') {
    guard.state = 'suspicious';
    guard.investigate = guard.lastSeen ? { ...guard.lastSeen, kind: 'glimpse' } : guard.investigate;
    events.onSuspicious(guard);
  }

  guard.stepTimer -= dt;
  const moving = guard.state !== 'suspicious' || !!guard.investigate;

  if (guard.state === 'patrol' || guard.state === 'return') {
    if (guard.path.length === 1) {
      // Sentry: sweep the doorway, readable and rhythmic.
      guard.sweepPhase += dt * 0.85;
      guard.angle = guard.homeAngle + Math.sin(guard.sweepPhase) * 0.95;
    } else {
      const wp = guard.path[guard.waypoint];
      if (guard.wait > 0) {
        guard.wait -= dt;
        guard.sweepPhase += dt * 1.4;
        guard.angle += Math.sin(guard.sweepPhase) * dt * 0.9;
      } else if (walkToward(guard, world, wp.x, wp.y, guard.speed * (guard.speedMul || 1), dt)) {
        guard.waypoint = (guard.waypoint + 1) % guard.path.length;
        guard.wait = guard.type === 'runner' ? 0.25 : 0.9;
        if (guard.state === 'return' && guard.waypoint === 1) guard.state = 'patrol';
      }
    }
    if (guard.state === 'return' && guard.path.length > 1) {
      const home = guard.path[0];
      if (dist(guard.x, guard.y, home.x, home.y) < 20) guard.state = 'patrol';
    }
  } else if (guard.state === 'suspicious' || guard.state === 'distracted') {
    const target = guard.investigate || guard.lastSeen;
    if (target) {
      const arrived = walkToward(guard, world, target.x, target.y, guard.speed * (guard.speedMul || 1) * 1.25 + 14, dt);
      if (arrived || dist(guard.x, guard.y, target.x, target.y) < 30) {
        guard.searchTimer += dt;
        guard.angle += dt * 1.7; // look around the noise
        if (guard.searchTimer > 2.2) {
          guard.searchTimer = 0;
          guard.investigate = null;
          guard.detect = Math.min(guard.detect, 0.3);
          guard.state = 'return';
          guard.waypoint = nearestWaypoint(guard);
        }
      }
    } else {
      guard.state = 'return';
      guard.waypoint = nearestWaypoint(guard);
    }
  } else if (guard.state === 'chase') {
    const target = vis > 0 ? player : (guard.lastSeen || player);
    walkToward(guard, world, target.x, target.y, guard.speed * (guard.speedMul || 1) * 1.85 + 46, dt);
    if (guard.type === 'captain' && !guard.calledAlarm) {
      guard.calledAlarm = true;
      events.onCaptainAlarm(guard);
    }
  } else if (guard.state === 'search') {
    const target = guard.lastSeen;
    if (target && dist(guard.x, guard.y, target.x, target.y) > 34) {
      walkToward(guard, world, target.x, target.y, guard.speed * (guard.speedMul || 1) * 1.35 + 18, dt);
    } else {
      guard.angle += dt * 2.1;
    }
    guard.searchTimer -= dt;
    if (guard.searchTimer <= 0) {
      guard.state = 'return';
      guard.calledAlarm = false;
      guard.waypoint = nearestWaypoint(guard);
    }
  }

  if (moving && guard.speed > 0 && guard.stepTimer <= 0) {
    guard.stepTimer = guard.state === 'chase' ? 0.26 : 0.42;
    events.onGuardStep(guard);
  }
  guard.bobPhase += dt * (guard.state === 'chase' ? 13 : 8);
  return vis;
}

function nearestWaypoint(guard) {
  let best = 0, bestD = Infinity;
  guard.path.forEach((wp, i) => {
    const d = dist(guard.x, guard.y, wp.x, wp.y);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

export function guardIntentText(guard) {
  if (guard.state === 'chase') return 'sees you — break line of sight!';
  if (guard.state === 'suspicious') return guard.investigate?.kind === 'stone' ? 'heard a stone…' : 'something moved…';
  if (guard.state === 'search') return 'searching your last spot';
  if (guard.state === 'distracted') return 'watching the noise';
  if (guard.state === 'return') return 'returning to patrol';
  return guard.path.length === 1 ? 'sweeping the doorway' : 'on patrol';
}
