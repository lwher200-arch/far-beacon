// The heads-up display: fuel, credits, relics, the mission clock, the current
// objective, the discovery log, a minimap of the Reach and a compass arrow to
// the next thing worth reaching. Drawn on the canvas so it is in every shot.
import { formatMissionTime } from './discovery-log.js';

export function drawHud(ctx, game) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const { ship, credits, relics, missionTime, log, mode } = game;

  // Top bar.
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = 'rgba(120,160,220,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(W, 46.5);
  ctx.stroke();

  // Fuel gauge.
  ctx.fillStyle = '#e6eeff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUEL', 16, 24);
  const fuelW = 170;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(66, 14, fuelW, 18);
  const fuelFrac = ship.fuel / 100;
  ctx.fillStyle = fuelFrac > 0.5 ? '#6fd8a0' : fuelFrac > 0.25 ? '#ffd94a' : '#ff6a5a';
  ctx.fillRect(66, 14, fuelW * fuelFrac, 18);
  ctx.fillStyle = '#04060f';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`${Math.ceil(ship.fuel)}`, 66 + fuelW / 2 - 10, 24);
  if (ship.fuel <= 25 && mode === 'playing') {
    ctx.fillStyle = Math.floor(game.frame / 30) % 2 === 0 ? '#ff6a5a' : '#ffb0a0';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('LOW FUEL', 250, 24);
  }

  // Credits.
  ctx.fillStyle = '#e6eeff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('CREDITS', 340, 24);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`${credits} cr`, 412, 24);

  // Relics: three diamonds, filled as they are found.
  ctx.fillStyle = '#e6eeff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('RELICS', 540, 24);
  for (let i = 0; i < 3; i++) {
    const cx = 606 + i * 26;
    ctx.save();
    ctx.translate(cx, 23);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i < relics ? '#ffd94a' : 'rgba(255,255,255,0.16)';
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-6, -6, 12, 12);
    ctx.strokeRect(-6, -6, 12, 12);
    ctx.restore();
  }

  // Mission clock.
  ctx.fillStyle = '#e6eeff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('TIME', 700, 24);
  ctx.fillStyle = '#aee2ff';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(formatMissionTime(missionTime), 748, 24);

  // Objective line, right of the clock.
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '12px monospace';
  ctx.fillText(objectiveText(game), 850, 24);

  // Discovery log, bottom left.
  const logLines = log.entries.slice(-6);
  const logH = 22 + logLines.length * 18;
  ctx.fillStyle = 'rgba(4,8,18,0.66)';
  ctx.fillRect(12, H - logH - 12, 460, logH);
  ctx.strokeStyle = 'rgba(120,160,220,0.3)';
  ctx.strokeRect(12.5, H - logH - 11.5, 460, logH);
  ctx.fillStyle = '#8fb8e8';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('— DISCOVERY LOG —', 24, H - logH + 8);
  ctx.font = '12px monospace';
  logLines.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'find' ? '#ffd94a' : entry.kind === 'warn' ? '#ff9a8a' : '#d5e2f5';
    ctx.fillText(`[${entry.time}] ${entry.text}`, 24, H - logH + 28 + i * 18);
  });

  drawMinimap(ctx, game);
  drawCompass(ctx, game);
  drawContextHint(ctx, game);
}

export function objectiveText(game) {
  if (game.mode === 'won') return 'BEACON REKINDLED — run complete';
  if (game.mode === 'lost') return 'OUT OF FUEL — press R to try again';
  if (game.relics >= 3) return 'All relics aboard — reach the FAR BEACON';
  const unscannedRelic = game.system.planets.find((p) => p.yield.type === 'relic' && !p.scanned);
  if (unscannedRelic) return `Find ${3 - game.relics} more relic${3 - game.relics === 1 ? '' : 's'} — scan worlds (E)`;
  return `Dock a relic world (F) — ${3 - game.relics} to go`;
}

function drawMinimap(ctx, game) {
  const W = ctx.canvas.width;
  const size = 150;
  const ox = W - size - 14;
  const oy = 60;
  const scale = size / (2 * 3400);
  const px = (x) => ox + size / 2 + x * scale;
  const py = (y) => oy + size / 2 + y * scale;
  ctx.fillStyle = 'rgba(4,8,18,0.66)';
  ctx.fillRect(ox, oy, size, size);
  ctx.strokeStyle = 'rgba(120,160,220,0.35)';
  ctx.strokeRect(ox + 0.5, oy + 0.5, size, size);
  ctx.fillStyle = '#8fb8e8';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('THE VEYL REACH', ox + 6, oy + 13);
  // Slipstream lane.
  const slip = game.system.anomalies.find((a) => a.kind === 'slipstream');
  if (slip) {
    ctx.strokeStyle = 'rgba(120,220,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px(slip.laneFrom.x), py(slip.laneFrom.y));
    ctx.lineTo(px(slip.laneTo.x), py(slip.laneTo.y));
    ctx.stroke();
  }
  const dot = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px(x), py(y), r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(game.system.station.x, game.system.station.y, 3.5, '#ffd94a');
  for (const p of game.system.planets) {
    const isRelic = p.yield.type === 'relic';
    dot(p.x, p.y, isRelic && p.scanned ? 4 : 2.5, isRelic && p.scanned ? '#ffd94a' : '#cfe0ff');
  }
  for (const a of game.system.anomalies) {
    if (a.kind !== 'slipstream') dot(a.x, a.y, 2.5, '#c08aff');
  }
  if (game.system.hiddenCache.revealed && !game.system.hiddenCache.used) {
    dot(game.system.hiddenCache.x, game.system.hiddenCache.y, 3, '#6fd8ff');
  }
  dot(game.system.beacon.x, game.system.beacon.y, 4, game.system.beacon.lit ? '#ffd94a' : '#5a6a86');
  // The ship, always on top.
  dot(game.ship.x, game.ship.y, 3.5, '#ffffff');
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(px(game.ship.x), py(game.ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCompass(ctx, game) {
  if (game.mode !== 'playing') return;
  const target = compassTarget(game);
  if (!target) return;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const cx = W / 2;
  const cy = H / 2;
  const angle = Math.atan2(target.y - game.ship.y, target.x - game.ship.x);
  const dist = Math.hypot(target.x - game.ship.x, target.y - game.ship.y);
  const ax = cx + Math.cos(angle) * 150;
  const ay = cy + Math.sin(angle) * 150;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(255,217,74,0.9)';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,217,74,0.9)';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${target.name.toUpperCase()} ${Math.round(dist)}u`, ax, ay + 26);
}

function compassTarget(game) {
  const { system, relics } = game;
  if (relics >= 3) return system.beacon;
  const unscannedRelic = system.planets.find((p) => p.yield.type === 'relic' && !p.scanned);
  if (unscannedRelic) return unscannedRelic;
  const undockedRelic = system.planets.find((p) => p.yield.type === 'relic' && !p.docked);
  if (undockedRelic) return undockedRelic;
  return system.beacon;
}

function drawContextHint(ctx, game) {
  if (game.mode !== 'playing') return;
  const hint = game.dockTarget
    ? `Press F to dock at ${game.dockTarget.name}`
    : game.scanTarget
      ? `Press E to scan ${game.scanTarget.name}  ·  click a world to target it`
      : 'W thrust · A/D turn · S brake · E scan · F dock · M mute';
  ctx.fillStyle = 'rgba(230,238,255,0.9)';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(hint, ctx.canvas.width / 2, ctx.canvas.height - 16);
}

// Full-screen banners for the title, victory and loss screens.
export function drawBanner(ctx, game) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.fillStyle = 'rgba(3,5,12,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (game.mode === 'title') {
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 64px monospace';
    ctx.fillText('FAR BEACON', W / 2, H / 2 - 130);
    ctx.fillStyle = '#aee2ff';
    ctx.font = '20px monospace';
    ctx.fillText('a salvage run to the edge of the Veyl Reach', W / 2, H / 2 - 92);
    ctx.fillStyle = '#e6eeff';
    ctx.font = '15px monospace';
    ctx.fillText('The beacon has gone dark. Find 3 relics of the First Lanterns', W / 2, H / 2 - 34);
    ctx.fillText('and carry them home to rekindle it. Fuel is life — spend it wisely.', W / 2, H / 2 - 10);
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('W thrust · A/D turn · S brake · E scan · F dock · click a world to scan it', W / 2, H / 2 + 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(Math.floor(game.frame / 40) % 2 === 0 ? '— press ENTER to launch —' : ' ', W / 2, H / 2 + 78);
  } else if (game.mode === 'won') {
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 56px monospace';
    ctx.fillText('BEACON REKINDLED', W / 2, H / 2 - 60);
    ctx.fillStyle = '#e6eeff';
    ctx.font = '18px monospace';
    ctx.fillText(`The Far Beacon burns again. ${game.credits} credits salvaged in ${formatMissionTime(game.missionTime)}.`, W / 2, H / 2 - 8);
    ctx.fillStyle = '#aee2ff';
    ctx.font = '16px monospace';
    ctx.fillText('The Lantern Cooperative thanks you, pilot. Press R to fly again.', W / 2, H / 2 + 30);
  } else if (game.mode === 'lost') {
    ctx.fillStyle = '#ff6a5a';
    ctx.font = 'bold 56px monospace';
    ctx.fillText('OUT OF FUEL', W / 2, H / 2 - 60);
    ctx.fillStyle = '#e6eeff';
    ctx.font = '18px monospace';
    ctx.fillText('The Mothlight drifts cold and dark, far from Hearth Station.', W / 2, H / 2 - 8);
    ctx.fillStyle = '#aee2ff';
    ctx.font = '16px monospace';
    ctx.fillText('Press R to try again — plan the route, mind the gauge.', W / 2, H / 2 + 30);
  }
}
