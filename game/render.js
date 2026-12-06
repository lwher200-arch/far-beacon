// Everything the camera sees: the starfield, the slipstream lane, the station,
// the planets, the anomalies, the beacon, the ship with its thrust flame, the
// scan pulse and the exhaust particles. All art is drawn here, in code.
import { drawPlanet } from './planets.js';

export function renderWorld(ctx, game, camera, frame) {
  const { system, ship, particles, scanPulse } = game;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);

  // Screen-space sky stars first, so the sky reads even where the world is empty.
  for (const star of system.skyStars) {
    const wrap = (v, m) => ((v % m) + m) % m;
    const sx = wrap(star.x - camera.x * 0.03, W);
    const sy = wrap(star.y - camera.y * 0.03, H);
    const tw = 0.5 + 0.5 * Math.sin(frame * 0.015 + star.twinkle);
    ctx.globalAlpha = tw * 0.9;
    ctx.fillStyle = star.warm ? '#ffe8c0' : '#cfe0ff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Starfield, with a slow twinkle and a parallax offset from the camera.
  for (const star of system.stars) {
    const sx = star.x - camera.x + W / 2;
    const sy = star.y - camera.y + H / 2;
    if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(frame * 0.02 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.warm ? '#ffe8c0' : '#cfe0ff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const toScreen = (x, y) => ({ x: x - camera.x + W / 2, y: y - camera.y + H / 2 });

  // The Long Slip: a glowing lane the ship can ride.
  const slip = system.anomalies.find((a) => a.kind === 'slipstream');
  if (slip) {
    const a = toScreen(slip.laneFrom.x, slip.laneFrom.y);
    const b = toScreen(slip.laneTo.x, slip.laneTo.y);
    const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grad.addColorStop(0, 'rgba(120,220,255,0.05)');
    grad.addColorStop(0.5, 'rgba(120,220,255,0.22)');
    grad.addColorStop(1, 'rgba(255,217,74,0.18)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,230,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -frame * 0.6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const label = toScreen(slip.x, slip.y);
    ctx.fillStyle = 'rgba(170,225,255,0.85)';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('THE LONG SLIP', label.x, label.y - 18);
  }

  // Hearth Station: a ring with docking arms.
  drawStation(ctx, toScreen(system.station.x, system.station.y), system.station.radius, frame);

  // The hidden fuel cache, once the nebula reveals it.
  if (system.hiddenCache.revealed && !system.hiddenCache.used) {
    const c = toScreen(system.hiddenCache.x, system.hiddenCache.y);
    const pulse = 0.6 + 0.4 * Math.sin(frame * 0.06);
    ctx.strokeStyle = `rgba(111,216,255,${0.5 * pulse + 0.3})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 30 + 4 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#6fd8ff';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⛽', c.x, c.y);
    ctx.font = '11px monospace';
    ctx.fillText('FUEL CACHE', c.x, c.y + 44);
  }

  // Planets, with their seeded surfaces.
  for (const planet of system.planets) {
    const p = toScreen(planet.x, planet.y);
    drawPlanet(ctx, { ...planet, x: p.x, y: p.y }, frame);
  }

  // Anomalies.
  for (const anomaly of system.anomalies) {
    if (anomaly.kind === 'slipstream') continue;
    const a = toScreen(anomaly.x, anomaly.y);
    if (anomaly.kind === 'derelict') drawDerelict(ctx, a.x, a.y, frame);
    if (anomaly.kind === 'nebula') drawNebula(ctx, a.x, a.y, anomaly.radius, frame);
    ctx.fillStyle = 'rgba(230,238,255,0.9)';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(anomaly.name.toUpperCase(), a.x, a.y + anomaly.radius + 10);
  }

  // The Far Beacon: dark until three relics wake it.
  drawBeacon(ctx, toScreen(system.beacon.x, system.beacon.y), system.beacon, frame);

  // Exhaust particles.
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camera.x + W / 2, p.y - camera.y + H / 2, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The scan pulse, an expanding ring that answers with what it finds.
  if (scanPulse) {
    const c = toScreen(scanPulse.x, scanPulse.y);
    const t = scanPulse.age / scanPulse.duration;
    ctx.strokeStyle = `rgba(120,220,255,${1 - t})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 20 + t * scanPulse.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(120,220,255,${0.5 * (1 - t)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 10 + t * scanPulse.range * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The ship: a silhouette you know, with a flame while the engine burns.
  drawShip(ctx, ship, camera, frame);
}

function drawStation(ctx, pos, radius, frame) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.strokeStyle = '#9fb8d8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(159,184,216,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  // Rotating docking arms.
  ctx.rotate(frame * 0.004);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#c8d8ea';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(radius * 0.6, 0);
    ctx.lineTo(radius * 1.15, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(radius * 1.2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(230,238,255,0.92)';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HEARTH STATION', pos.x, pos.y + radius + 22);
  ctx.fillStyle = 'rgba(160,200,255,0.75)';
  ctx.font = '11px monospace';
  ctx.fillText('dock to refuel — F', pos.x, pos.y + radius + 38);
}

function drawDerelict(ctx, x, y, frame) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5 + Math.sin(frame * 0.005) * 0.05);
  ctx.strokeStyle = '#b8a888';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.lineTo(10, -14);
  ctx.lineTo(28, 0);
  ctx.lineTo(8, 12);
  ctx.lineTo(-24, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,180,90,0.9)';
  ctx.beginPath();
  ctx.arc(18, -4, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawNebula(ctx, x, y, radius, frame) {
  for (let i = 0; i < 3; i++) {
    const drift = Math.sin(frame * 0.008 + i * 2.1) * 8;
    const g = ctx.createRadialGradient(x + drift, y, 4, x + drift, y, radius * (0.55 + i * 0.18));
    g.addColorStop(0, `rgba(${150 + i * 30},${110 + i * 20},220,${0.16 - i * 0.03})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x + drift, y, radius * (0.55 + i * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(220,200,255,0.9)';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
}

function drawBeacon(ctx, pos, beacon, frame) {
  const lit = beacon.lit;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  if (lit) {
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 90);
    glow.addColorStop(0, 'rgba(255,217,74,0.55)');
    glow.addColorStop(1, 'rgba(255,217,74,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 90, 0, Math.PI * 2);
    ctx.fill();
    // Rotating light beam.
    ctx.rotate(frame * 0.01);
    ctx.fillStyle = 'rgba(255,217,74,0.25)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(70, -14);
    ctx.lineTo(70, 14);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-frame * 0.01);
  }
  ctx.strokeStyle = lit ? '#ffd94a' : '#5a6a86';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(0, 20);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -38, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = lit ? '#ffd94a' : '#3a4a62';
  ctx.beginPath();
  ctx.arc(0, -38, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = lit ? '#ffd94a' : 'rgba(200,210,230,0.85)';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FAR BEACON', pos.x, pos.y + 56);
  ctx.fillStyle = 'rgba(160,200,255,0.75)';
  ctx.font = '11px monospace';
  ctx.fillText(lit ? 'LIT — dock to finish the run' : 'DARK — needs 3 relics', pos.x, pos.y + 72);
}

function drawShip(ctx, ship, camera, frame) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const sx = ship.x - camera.x + W / 2;
  const sy = ship.y - camera.y + H / 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.scale(1.35, 1.35);
  // Thrust flame, flickering.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(frame * 0.9) * 4 + Math.random() * 3;
    const flame = ctx.createLinearGradient(0, 8, 0, 8 + flick + 14);
    flame.addColorStop(0, 'rgba(255,220,120,0.95)');
    flame.addColorStop(0.5, 'rgba(255,140,60,0.8)');
    flame.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-5, 8);
    ctx.lineTo(0, 8 + flick + 12);
    ctx.lineTo(5, 8);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart silhouette with swept wings.
  ctx.fillStyle = '#dfe8f5';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(5, 6);
  ctx.lineTo(13, 12);
  ctx.lineTo(4, 9);
  ctx.lineTo(0, 12);
  ctx.lineTo(-4, 9);
  ctx.lineTo(-13, 12);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fd8ff';
  ctx.beginPath();
  ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(223,232,245,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
