// Flight model: throttle discipline, stall, gusts, thermals, fuel and hull.
// Speeds are metres per second inside; the HUD converts to knots.
import { terrainHeight, THERMALS } from "./world.js";

export const KNOTS = 1.94384;

export function newPlane() {
  return {
    x: 0, y: 330, z: -1150, heading: 0, pitch: 0.04, roll: 0,
    speed: 52, throttle: 0.72, vy: 0, fuel: 100, hull: 100,
    stalled: false, grounded: false, crashed: false, landed: false,
    gust: 0, thermal: 0, shake: 0, prop: 0,
  };
}

export function stepFlight(p, input, dt, time) {
  if (p.crashed) { p.speed = Math.max(0, p.speed - 30 * dt); return p; }
  const authority = Math.min(1, p.speed / 42); // controls answer less when slow
  p.throttle = clamp(p.throttle + input.throttle * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;
  p.roll += (input.roll * 0.95 * authority - p.roll) * Math.min(1, dt * 4.2);
  p.pitch = clamp(p.pitch + input.pitch * dt * 0.62 * authority, -0.62, 0.58);
  if (!input.pitch) p.pitch += (0.02 - p.pitch) * dt * 0.7;
  p.heading += (Math.sin(p.roll) * 0.72 + input.yaw * 0.28) * dt * authority;

  const drag = 0.0016 * p.speed * p.speed + Math.abs(p.roll) * 2.4;
  const thrust = p.throttle * 17.5;
  p.speed = clamp(p.speed + (thrust - drag - Math.sin(p.pitch) * 13.5) * dt, 0, 96);
  p.stalled = p.speed < 27 && !p.grounded;
  if (p.stalled) { p.pitch -= dt * 0.55; p.shake = Math.min(1, p.shake + dt * 3); }
  else p.shake = Math.max(0, p.shake - dt * 2.5);

  p.gust = Math.sin(time * 0.7 + p.z * 0.0011) * input.wind;
  p.thermal = 0;
  for (const t of THERMALS) {
    const d = Math.hypot(p.x - t.x, p.z - t.z);
    if (d < t.r) p.thermal = Math.max(p.thermal, t.lift * (1 - d / t.r));
  }
  const lift = p.stalled ? -9 : Math.sin(p.pitch) * p.speed * 0.82;
  p.vy = lift + p.thermal - Math.max(0, 30 - p.speed) * 0.22;
  p.x += Math.sin(p.heading) * p.speed * dt + p.gust * dt * 2.2;
  p.z += Math.cos(p.heading) * p.speed * dt;
  p.y += p.vy * dt;
  p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.62));
  p.prop += dt * (6 + p.throttle * 46);

  const ground = Math.max(0, terrainHeight(p.x, p.z));
  if (p.y <= ground + 7) {
    const gentle = p.vy > -6.5 && Math.abs(p.roll) < 0.32 && p.speed < 39;
    p.y = ground + 7;
    if (gentle && ground > 8) {
      p.grounded = true; p.landed = true; p.vy = 0;
      p.speed = Math.max(0, p.speed - (input.brake ? 22 : 7) * dt);
      if (p.speed > 24) p.y += dt * 2; // still rolling fast enough to lift again
      else p.pitch += (0 - p.pitch) * dt * 3;
    } else {
      p.crashed = true; p.hull = Math.max(0, p.hull - (ground <= 8 ? 55 : 82));
      p.shake = 1;
    }
  } else if (p.y > ground + 26) { p.grounded = false; p.landed = false; }
  p.y = Math.min(p.y, 2400);
  return p;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function headingDegrees(p) {
  return ((Math.round(p.heading * 180 / Math.PI) % 360) + 360) % 360;
}
export function ringPassed(p, ring, prev) {
  // Crossed the ring plane between frames and stayed inside its hoop.
  const crossed = (prev.z - ring.z) * (p.z - ring.z) <= 0 && Math.abs(p.z - ring.z) < 90;
  return crossed && Math.hypot(p.x - ring.x, p.y - ring.y) < ring.r;
}
