// Procedural planet art: every world is drawn from its seeded bands, craters
// and base colour, so planets read as places and no two look alike.
function shadeColor(hex, delta) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + delta));
  const b = Math.max(0, Math.min(255, (n & 0xff) + delta));
  return `rgb(${r},${g},${b})`;
}

export function drawPlanet(ctx, planet, time) {
  const { x, y, radius: r } = planet;
  ctx.save();
  ctx.translate(x, y);
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.35);
  glow.addColorStop(0, shadeColor(planet.base, 30).replace('rgb', 'rgba').replace(')', ',0.25)'));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  body.addColorStop(0, shadeColor(planet.base, 42));
  body.addColorStop(0.7, planet.base);
  body.addColorStop(1, shadeColor(planet.base, -46));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  for (const band of planet.bands) {
    ctx.fillStyle = shadeColor(planet.base, band.shade);
    ctx.globalAlpha = 0.5;
    ctx.fillRect(-r, band.offset * r, r * 2, band.width * r);
  }
  ctx.globalAlpha = 1;
  // Craters.
  for (const c of planet.craters) {
    ctx.fillStyle = shadeColor(planet.base, -30);
    ctx.beginPath();
    ctx.arc(c.x * r, c.y * r, c.r * r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shadeColor(planet.base, 18);
    ctx.beginPath();
    ctx.arc(c.x * r - c.r * r * 0.25, c.y * r - c.r * r * 0.25, c.r * r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Night side.
  const night = ctx.createLinearGradient(-r, 0, r, 0);
  night.addColorStop(0, 'rgba(0,0,10,0.42)');
  night.addColorStop(0.55, 'rgba(0,0,10,0)');
  ctx.fillStyle = night;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  // Rings for the ringed worlds.
  if (planet.ringed) {
    ctx.strokeStyle = 'rgba(210,190,150,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 0.32, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(210,190,150,0.28)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.65, r * 0.38, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // A scanned world wears its marker: relic diamond, fuel drop, or ore pick.
  if (planet.scanned) {
    ctx.fillStyle = planet.yield.type === 'relic' ? '#ffd94a' : planet.yield.type === 'fuel' ? '#6fd8ff' : '#ffb347';
    ctx.font = `bold ${Math.round(r * 0.42)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mark = planet.yield.type === 'relic' ? '◆' : planet.yield.type === 'fuel' ? '⛽' : '⬢';
    ctx.fillText(mark, 0, -r * 0.05);
  }
  ctx.restore();
  // Name label, always legible.
  ctx.save();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(230,238,255,0.92)';
  ctx.fillText(planet.name.toUpperCase(), x, y + r + 8);
  if (planet.scanned && !planet.docked) {
    ctx.fillStyle = 'rgba(160,200,255,0.75)';
    ctx.font = '11px monospace';
    ctx.fillText(planet.yield.type === 'relic' ? 'RELIC HERE — dock to take it' : planet.yield.type === 'fuel' ? 'FUEL SEEP — dock to siphon' : `ORE — dock for ${planet.yield.amount} cr`, x, y + r + 24);
  }
  ctx.restore();
}
