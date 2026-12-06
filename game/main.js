// Far Beacon: boot, the game loop, and the rules that tie the pieces together.
// Fly the skiff Mothlight, scan worlds, dock to take what they hold, and carry
// three relics to the Far Beacon before the fuel gauge reaches zero.
import { createShip, stepShipPhysics, shipSpeed, distanceToSurface, SHIP } from './ship.js';
import { buildStarSystem, nearestBody, planetContentsText } from './starmap.js';
import { createDiscoveryLog, addLogEntry, applyDiscoveryEffect, formatMissionTime } from './discovery-log.js';
import { renderWorld } from './render.js';
import { drawHud, drawBanner, objectiveText } from './hud.js';
import { createSoundBank } from './audio.js';
import { createInput, readFlightControls } from './input.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const SCAN_RANGE = 520;
const DOCK_SPEED = 45;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function createGame(seedValue) {
  return {
    seed: seedValue,
    system: buildStarSystem(seedValue),
    ship: createShip(),
    log: createDiscoveryLog(),
    sound: createSoundBank(),
    mode: 'title',
    paused: false,
    credits: 0,
    relics: 0,
    missionTime: 0,
    frame: 0,
    camera: { x: 90, y: 60 },
    particles: [],
    scanPulse: null,
    scanTarget: null,
    dockTarget: null,
    slipstreamKnown: false,
    slipstreamRidden: false,
    shotMode: shot,
  };
}

const game = createGame(seed);
const input = createInput(canvas);

if (shot === 'start') stageStartShot(game);
else if (shot === 'play') stagePlayShot(game);
else if (shot === 'end') stageEndShot(game);

function stageStartShot(g) {
  g.mode = 'title';
  // Ship parked clear of the station, nose toward it, so the station, the
  // ship and their labels never sit on top of each other.
  g.ship.x = 200;
  g.ship.y = 140;
  g.ship.angle = Math.atan2(0 - g.ship.y, 0 - g.ship.x);
  // Camera sits above the ship, so the station and the ship show below the
  // title text instead of behind it.
  g.camera = { x: g.ship.x, y: g.ship.y - 230 };
  addLogEntry(g.log, 0, 'Mission accepted: rekindle the Far Beacon.', 'info');
}

function stagePlayShot(g) {
  g.mode = 'playing';
  const karg = g.system.planets.find((p) => p.name === 'Karg');
  const vireo = g.system.planets.find((p) => p.name === 'Vireo');
  // Ship placed so Karg sits fully in frame, upper right of the ship.
  g.ship.x = 980;
  g.ship.y = -460;
  g.ship.vx = 120;
  g.ship.vy = 40;
  g.ship.angle = Math.atan2(karg.y - g.ship.y, karg.x - g.ship.x);
  g.ship.fuel = 62;
  g.ship.thrusting = true;
  g.credits = 340;
  g.relics = 1;
  g.missionTime = 372;
  karg.scanned = true;
  vireo.scanned = true;
  vireo.docked = true;
  g.scanPulse = { x: karg.x, y: karg.y, range: 260, age: 0.25, duration: 1.2, revealed: true };
  g.scanTarget = karg;
  addLogEntry(g.log, 41, 'Scanned Tessell: ore veins — 140 credits of salvage.', 'info');
  addLogEntry(g.log, 128, 'Docked at Tessell: +140 cr.', 'info');
  addLogEntry(g.log, 214, 'Scanned Vireo: a RELIC of the First Lanterns.', 'find');
  addLogEntry(g.log, 260, 'Docked at Vireo: relic 1 of 3 aboard.', 'find');
  addLogEntry(g.log, 372, 'Scanning Karg — volcanic, ore-rich.', 'info');
  g.camera = { x: g.ship.x, y: g.ship.y };
}

function stageEndShot(g) {
  g.mode = 'won';
  for (const p of g.system.planets) {
    if (p.yield.type === 'relic') {
      p.scanned = true;
      p.docked = true;
    }
  }
  g.system.beacon.lit = true;
  g.ship.x = g.system.beacon.x - 70;
  g.ship.y = g.system.beacon.y + 30;
  g.ship.vx = 0;
  g.ship.vy = 0;
  g.ship.angle = Math.atan2(g.system.beacon.y - g.ship.y, g.system.beacon.x - g.ship.x);
  g.ship.fuel = 18;
  g.credits = 860;
  g.relics = 3;
  g.missionTime = 1184;
  addLogEntry(g.log, 214, 'Docked at Vireo: relic 1 of 3 aboard.', 'find');
  addLogEntry(g.log, 588, 'Albatross survey data recovered — RELIC worlds marked.', 'find');
  addLogEntry(g.log, 812, 'Docked at Nadir: relic 2 of 3 aboard.', 'find');
  addLogEntry(g.log, 1040, 'Docked at Pell: relic 3 of 3 aboard. The beacon wakes.', 'find');
  addLogEntry(g.log, 1184, 'Docked at the Far Beacon. BEACON REKINDLED.', 'find');
  // Camera sits above the ship, so the lit beacon shows below the victory text.
  g.camera = { x: g.ship.x, y: g.ship.y - 230 };
}

// ---- actions ---------------------------------------------------------------

function tryScan(g, body) {
  if (!body || g.mode !== 'playing') return;
  const d = Math.hypot(body.x - g.ship.x, body.y - g.ship.y) - (body.radius || 0);
  if (d > SCAN_RANGE) {
    addLogEntry(g.log, g.missionTime, `${body.name} is out of scan range — fly closer.`, 'warn');
    return;
  }
  if (g.ship.fuel < SHIP.scanFuelCost) return;
  g.ship.fuel -= SHIP.scanFuelCost;
  g.scanPulse = { x: body.x, y: body.y, range: 340, age: 0, duration: 1.2, revealed: false, body };
  g.sound.scanBlip();
}

function revealScan(g) {
  const body = g.scanPulse.body;
  if (!body) return;
  if (body.yield) {
    // A planet: mark it scanned and report what it holds.
    body.scanned = true;
    addLogEntry(g.log, g.missionTime, `Scanned ${body.name}: ${planetContentsText(body)}.`, body.yield.type === 'relic' ? 'find' : 'info');
    if (body.yield.type === 'relic') g.sound.discoveryChime();
  } else if (body.kind === 'derelict' || body.kind === 'nebula' || body.kind === 'slipstream') {
    // An anomaly: the discovery changes the map.
    body.discovered = true;
    const line = applyDiscoveryEffect(g, body, g.missionTime);
    if (line) addLogEntry(g.log, g.missionTime, line, 'find');
    g.sound.discoveryChime();
  } else if (body.id === 'hearth-station') {
    addLogEntry(g.log, g.missionTime, 'Hearth Station: dock here to refuel — free, always.', 'info');
  } else if (body.id === 'far-beacon') {
    addLogEntry(g.log, g.missionTime, g.system.beacon.lit ? 'The Far Beacon burns — dock to finish the run.' : 'The Far Beacon is dark. It needs 3 relics to wake.', 'info');
  }
}

function tryDock(g) {
  const target = g.dockTarget;
  if (!target || g.mode !== 'playing') return;
  if (target.id === 'hearth-station') {
    g.ship.fuel = SHIP.maxFuel;
    g.ship.vx = 0;
    g.ship.vy = 0;
    addLogEntry(g.log, g.missionTime, 'Docked at Hearth Station: tanks full.', 'info');
    g.sound.dockThunk();
    return;
  }
  if (target.id === 'far-beacon') {
    if (g.system.beacon.lit && g.relics >= 3) {
      g.mode = 'won';
      addLogEntry(g.log, g.missionTime, 'Docked at the Far Beacon. BEACON REKINDLED.', 'find');
      g.sound.winFanfare();
    } else {
      addLogEntry(g.log, g.missionTime, 'The beacon is dark — it wakes only with 3 relics aboard.', 'warn');
    }
    return;
  }
  if (target === g.system.hiddenCache) {
    g.ship.fuel = Math.min(SHIP.maxFuel, g.ship.fuel + target.amount);
    target.used = true;
    addLogEntry(g.log, g.missionTime, `Siphoned the hidden cache: +${target.amount} fuel.`, 'find');
    g.sound.dockThunk();
    return;
  }
  if (target.yield) {
    if (target.docked) {
      addLogEntry(g.log, g.missionTime, `${target.name} is already stripped — nothing left here.`, 'info');
      return;
    }
    target.docked = true;
    if (target.yield.type === 'ore') {
      g.credits += target.yield.amount;
      addLogEntry(g.log, g.missionTime, `Docked at ${target.name}: +${target.yield.amount} cr of ore.`, 'info');
    } else if (target.yield.type === 'fuel') {
      g.ship.fuel = Math.min(SHIP.maxFuel, g.ship.fuel + target.yield.amount);
      addLogEntry(g.log, g.missionTime, `Docked at ${target.name}: siphoned +${target.yield.amount} fuel.`, 'info');
    } else {
      g.relics += 1;
      addLogEntry(g.log, g.missionTime, `Docked at ${target.name}: relic ${g.relics} of 3 aboard.`, 'find');
      if (g.relics >= 3) {
        g.system.beacon.lit = true;
        addLogEntry(g.log, g.missionTime, 'Three relics aboard — the Far Beacon wakes. Fly to it.', 'find');
      }
    }
    g.sound.dockThunk();
    return;
  }
  // Anomalies are scanned, not docked.
  addLogEntry(g.log, g.missionTime, `${target.name}: scan it (E) — there is nothing to dock with.`, 'info');
}

function updateSlipstream(g, dt) {
  const slip = g.system.anomalies.find((a) => a.kind === 'slipstream');
  const a = slip.laneFrom;
  const b = slip.laneTo;
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  let t = ((g.ship.x - a.x) * abx + (g.ship.y - a.y) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  const dist = Math.hypot(g.ship.x - cx, g.ship.y - cy);
  if (dist < 90 && t > 0.02 && t < 0.98) {
    const laneLen = Math.hypot(abx, aby);
    g.ship.vx += (abx / laneLen) * 150 * dt;
    g.ship.vy += (aby / laneLen) * 150 * dt;
    if (!g.slipstreamRidden) {
      g.slipstreamRidden = true;
      addLogEntry(g.log, g.missionTime, 'Riding the Long Slip — the lane throws you toward the beacon.', 'find');
      g.sound.discoveryChime();
    }
  }
}

// ---- the loop ---------------------------------------------------------------

function update(g, dt) {
  g.missionTime += dt;
  const controls = readFlightControls(input);
  const thrusting = stepShipPhysics(g.ship, controls, dt);
  g.sound.setThrust(thrusting);
  updateSlipstream(g, dt);

  // Exhaust particles while the engine burns.
  if (thrusting) {
    for (let i = 0; i < 2; i++) {
      const back = g.ship.angle + Math.PI;
      g.particles.push({
        x: g.ship.x + Math.cos(back) * 14 + (Math.random() - 0.5) * 6,
        y: g.ship.y + Math.sin(back) * 14 + (Math.random() - 0.5) * 6,
        vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
        vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
        life: 0.5,
        maxLife: 0.5,
        size: 2 + Math.random() * 2,
        color: Math.random() < 0.5 ? '#ffb347' : '#ff7a3c',
      });
    }
  }
  for (const p of g.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  g.particles = g.particles.filter((p) => p.life > 0);

  // Scan pulse: reveal at 0.6s, fade out by 1.2s.
  if (g.scanPulse) {
    g.scanPulse.age += dt;
    if (!g.scanPulse.revealed && g.scanPulse.age >= 0.6) {
      g.scanPulse.revealed = true;
      revealScan(g);
    }
    if (g.scanPulse.age >= g.scanPulse.duration) g.scanPulse = null;
  }

  // Nearest dockable body and nearest scannable body.
  const near = nearestBody(g.system, g.ship.x, g.ship.y, 40);
  g.dockTarget = near && shipSpeed(g.ship) < DOCK_SPEED ? near : null;
  if (g.system.hiddenCache.revealed && !g.system.hiddenCache.used) {
    const d = distanceToSurface(g.ship, g.system.hiddenCache);
    if (d < 40 && shipSpeed(g.ship) < DOCK_SPEED) g.dockTarget = g.system.hiddenCache;
  }
  const scanNear = nearestBody(g.system, g.ship.x, g.ship.y, SCAN_RANGE);
  g.scanTarget = scanNear;

  // Click a world to target it — and scan it at once when it is in range.
  if (input.mouse.clicked) {
    const wx = input.mouse.clicked.x - VIEW_W / 2 + g.camera.x;
    const wy = input.mouse.clicked.y - VIEW_H / 2 + g.camera.y;
    const clicked = nearestBody(g.system, wx, wy, 70);
    if (clicked) {
      g.scanTarget = clicked;
      const d = Math.hypot(clicked.x - g.ship.x, clicked.y - g.ship.y) - clicked.radius;
      if (d <= SCAN_RANGE) tryScan(g, clicked);
    }
  }

  if (input.wasPressed('KeyE')) tryScan(g, g.scanTarget);
  if (input.wasPressed('KeyF')) tryDock(g);
  if (input.wasPressed('KeyM')) {
    const muted = g.sound.toggleMute();
    addLogEntry(g.log, g.missionTime, muted ? 'Sound muted.' : 'Sound on.', 'info');
  }

  // Out of fuel, away from any dock: the run ends in the dark.
  if (g.ship.fuel <= 0 && !g.dockTarget && g.mode === 'playing') {
    g.mode = 'lost';
    g.sound.setThrust(false);
    g.sound.alarm();
  }

  // Camera follows the ship.
  g.camera.x = g.ship.x;
  g.camera.y = g.ship.y;
}

function render(g) {
  renderWorld(ctx, g, g.camera, g.frame);
  drawHud(ctx, g);
  if (g.mode !== 'playing') drawBanner(ctx, g);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.frame += 1;
  if (game.mode === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space')) {
      game.mode = 'playing';
      game.sound.ensure();
      addLogEntry(game.log, 0, 'Launched from Hearth Station. Scan worlds (E), dock (F).', 'info');
    }
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y - 230;
  } else if (!game.shotMode && input.wasPressed('KeyR')) {
    restart();
  } else if (!game.shotMode && input.wasPressed('KeyP') && game.mode === 'playing') {
    game.paused = !game.paused;
  } else if (game.mode === 'playing' && !game.shotMode && !game.paused) {
    update(game, dt);
  }
  render(game);
  input.endFrame();
  requestAnimationFrame(loop);
}

function restart() {
  const fresh = createGame(seed);
  fresh.sound = game.sound;
  Object.keys(fresh).forEach((k) => {
    game[k] = fresh[k];
  });
  game.mode = 'playing';
  addLogEntry(game.log, 0, 'Launched from Hearth Station. Scan worlds (E), dock (F).', 'info');
}

// First gesture wakes the audio context (browsers require it).
window.addEventListener('keydown', () => game.sound.ensure(), { once: true });
window.addEventListener('click', () => game.sound.ensure(), { once: true });

requestAnimationFrame(loop);

// Exposed for the play-test harness: the live state, read-only enough to check.
window.__farBeacon = { game, objectiveText };
