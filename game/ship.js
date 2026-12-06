// The salvage skiff Mothlight: thrust, inertia and drift, and the fuel those
// choices burn. Fuel is the route decision: every burn spends it, and only
// stations and fuel seeps put it back.
export const SHIP = {
  thrustAccel: 250,
  brakeAccel: 190,
  turnRate: 3.4,
  maxSpeed: 320,
  thrustFuelPerSecond: 2.4,
  brakeFuelPerSecond: 1.6,
  scanFuelCost: 2,
  maxFuel: 100,
};

export function createShip() {
  return {
    x: 90,
    y: 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.maxFuel,
    thrusting: false,
    braking: false,
  };
}

// One physics step. `controls` is { left, right, thrust, brake } booleans.
// Returns true while the main engine is burning, for the flame and the sound.
export function stepShipPhysics(ship, controls, dt) {
  if (controls.left) ship.angle -= SHIP.turnRate * dt;
  if (controls.right) ship.angle += SHIP.turnRate * dt;
  ship.thrusting = false;
  ship.braking = false;
  if (controls.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuelPerSecond * dt);
    ship.thrusting = true;
  }
  if (controls.brake && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const cut = Math.min(speed, SHIP.brakeAccel * dt);
      ship.vx -= nx * cut;
      ship.vy -= ny * cut;
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeFuelPerSecond * dt);
      ship.braking = true;
    }
  }
  // A whisper of drag, so drift is visible but the ship never quite stops itself.
  const drag = Math.pow(0.995, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: the void pushes a stray ship back inside.
  const r = Math.hypot(ship.x, ship.y);
  if (r > 3350) {
    ship.x = (ship.x / r) * 3350;
    ship.y = (ship.y / r) * 3350;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
  }
  return ship.thrusting;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Distance from the ship's hull to a body's surface; docking wants this small
// and the speed low.
export function distanceToSurface(ship, body) {
  return Math.hypot(body.x - ship.x, body.y - ship.y) - body.radius;
}
