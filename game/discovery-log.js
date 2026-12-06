// The discovery log: every scan, docking and find, stamped with the mission
// clock. Discoveries change the next move, so the log also carries the effects
// a discovery unlocks.
export function createDiscoveryLog() {
  return { entries: [] };
}

export function formatMissionTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function addLogEntry(log, seconds, text, kind = 'info') {
  log.entries.push({ time: formatMissionTime(seconds), text, kind });
  if (log.entries.length > 40) log.entries.shift();
}

// What a discovery does to the map. Returns the log line it writes.
export function applyDiscoveryEffect(game, body, seconds) {
  const { system, log } = game;
  if (body.kind === 'derelict') {
    for (const p of system.planets) {
      if (p.yield.type === 'relic') p.scanned = true;
    }
    return 'Albatross survey data recovered — RELIC worlds marked on the chart.';
  }
  if (body.kind === 'nebula') {
    system.hiddenCache.revealed = true;
    return 'Whisper Nebula sings back — a hidden FUEL CACHE glints at the far rim.';
  }
  if (body.kind === 'slipstream') {
    game.slipstreamKnown = true;
    return 'The Long Slip charted — ride the lane and it throws you toward the beacon.';
  }
  return null;
}
