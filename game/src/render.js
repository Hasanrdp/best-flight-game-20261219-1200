// Software 3D renderer on a 2D canvas: dawn sky, teal sea, volcanic isles,
// mail rings, strips, and the little coral mail plane in chase or cockpit view.
// Painter's algorithm throughout; no images, no library, deterministic scenery.
import { ISLES, RINGS, RUNWAYS, terrainHeight, seededRandom } from "./world.js";

export function makeCamera(plane, mode, w, h, time) {
  const back = mode === "cockpit" ? 2 : 34;
  const lift = mode === "cockpit" ? 3.2 : 11;
  const shake = plane.shake * 3;
  const cam = {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + lift + Math.sin(time * 31) * shake * 0.12,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading, pitch: plane.pitch * 0.82 - 0.03,
    roll: plane.roll * 0.58, focal: h * 1.18, cx: w / 2, cy: h * 0.52,
  };
  cam.project = (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
    let right = dx * ch - dz * sh;
    const depth0 = dx * sh + dz * ch;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    let up = dy * cp - depth0 * sp;
    const depth = dy * sp + depth0 * cp;
    if (depth < 4) return null;
    const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
    const rx = right * cr - up * sr, uy = right * sr + up * cr;
    return { x: cam.cx + cam.focal * rx / depth, y: cam.cy - cam.focal * uy / depth, d: depth, s: cam.focal / depth };
  };
  return cam;
}

function poly(ctx, pts, fill) {
  if (pts.length < 3 || pts.some((p) => !p)) return;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function drawSky(ctx, w, h, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#123a5e"); g.addColorStop(0.34, "#2a7d9b");
  g.addColorStop(0.55, "#e8a56b"); g.addColorStop(0.66, "#ffd9a0");
  g.addColorStop(0.68, "#1b7f8c"); g.addColorStop(1, "#0a4a63");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Fading dawn stars up top.
  const rnd = seededRandom(41);
  ctx.fillStyle = "rgba(255,244,214,.75)";
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w, y = rnd() * h * 0.3;
    ctx.globalAlpha = 0.25 + rnd() * 0.6; ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Sun low in the east-north-east, where the mail route runs.
  const sun = cam.project(cam.x + 5200, cam.y + 1150, cam.z + 9200);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 340);
    glow.addColorStop(0, "rgba(255,236,180,.95)");
    glow.addColorStop(0.18, "rgba(255,190,110,.55)");
    glow.addColorStop(1, "rgba(255,170,90,0)");
    ctx.fillStyle = glow; ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, 7); ctx.fillStyle = "#fff3cf"; ctx.fill();
  }
  // Sea sparkle lanes.
  ctx.strokeStyle = "rgba(255,214,150,.28)"; ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const z = cam.z + 240 + i * 190, x = cam.x + Math.sin(i * 7.3 + time * 0.4) * 900;
    const a = cam.project(x - 130, 0, z), b = cam.project(x + 130, 0, z);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
}

function drawSeaGrid(ctx, cam) {
  ctx.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    ctx.strokeStyle = "rgba(190,240,235,.13)";
    let prev = null;
    for (let j = 0; j <= 16; j++) {
      const p = cam.project(cam.x + i * 700, 0, cam.z + 160 + j * 620);
      if (p && prev) { ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
      prev = p;
    }
  }
}

function isleRing(isle, level, seed) {
  const rnd = seededRandom(seed);
  const pts = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const wobble = 0.82 + rnd() * 0.3;
    const r = isle.r * (1 - level * 0.78) * wobble;
    pts.push([isle.x + Math.cos(a) * r, Math.max(2, isle.h * level), isle.z + Math.sin(a) * r]);
  }
  return pts;
}

function drawIsles(ctx, cam, time) {
  const sorted = [...ISLES].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const isle of sorted) {
    const dist = Math.hypot(isle.x - cam.x, isle.z - cam.z);
    if (dist > 15000) continue;
    const seed = Math.abs(Math.round(isle.x + isle.z)) + 9;
    const beach = isleRing(isle, 0.02, seed).map((p) => cam.project(p[0], 3, p[2]));
    poly(ctx, beach, "#e9c98d");
    const levels = [
      [0.3, `hsl(${isle.hue} 42% 30%)`], [0.58, `hsl(${isle.hue} 46% 38%)`],
      [0.82, `hsl(${isle.hue + 8} 40% 47%)`], [1, isle.volcano ? "#5b4a44" : `hsl(${isle.hue + 14} 38% 55%)`],
    ];
    for (const [level, fill] of levels) {
      const pts = isleRing(isle, level, seed + level * 100).map((p) => cam.project(...p));
      poly(ctx, pts, fill);
      if (pts.every(Boolean)) {
        ctx.beginPath();
        pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.closePath(); ctx.strokeStyle = "rgba(8,44,40,.35)"; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    // Sunlit ridge line down the eastern flank.
    const peak = cam.project(isle.x, isle.h, isle.z);
    const foot = cam.project(isle.x + isle.r * 0.72, 8, isle.z + isle.r * 0.2);
    if (peak && foot && dist < 9000) {
      ctx.strokeStyle = "rgba(255,220,160,.5)"; ctx.lineWidth = Math.max(1, 900 / dist);
      ctx.beginPath(); ctx.moveTo(peak.x, peak.y); ctx.lineTo(foot.x, foot.y); ctx.stroke();
    }
    if (isle.volcano && peak) drawSmoke(ctx, peak, time, dist);
    if (peak && dist < 6800) {
      ctx.font = `700 ${Math.max(11, Math.min(19, 26000 / dist))}px system-ui,sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(6,34,46,.55)";
      const label = isle.name.toUpperCase();
      const tw = ctx.measureText(label).width + 16;
      ctx.beginPath(); ctx.roundRect(peak.x - tw / 2, peak.y - 34, tw, 22, 11); ctx.fill();
      ctx.fillStyle = "#ffe9c4"; ctx.fillText(label, peak.x, peak.y - 19);
    }
  }
}

function drawSmoke(ctx, peak, time, dist) {
  for (let i = 0; i < 7; i++) {
    const t = (time * 0.14 + i / 7) % 1;
    const x = peak.x + t * 90, y = peak.y - 12 - t * 120;
    const r = (10 + t * 42) * Math.min(1.4, 2600 / dist);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = `rgba(240,230,225,${0.34 * (1 - t)})`; ctx.fill();
  }
}

function drawRunways(ctx, cam) {
  for (const strip of RUNWAYS) {
    const dx = Math.sin(strip.heading), dz = Math.cos(strip.heading);
    const rx = Math.cos(strip.heading), rz = -Math.sin(strip.heading);
    const corner = (a, b) => cam.project(
      strip.x + dx * a * strip.length / 2 + rx * b * strip.width / 2,
      strip.y + 2, strip.z + dz * a * strip.length / 2 + rz * b * strip.width / 2);
    poly(ctx, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], "#33414a");
    ctx.strokeStyle = "#ffe9c4"; ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
    const a = corner(-1, 0), b = corner(1, 0);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.setLineDash([]);
    // Threshold lamps, lit amber.
    for (const s of [-1, 1]) for (const t of [-1, 0, 1]) {
      const p = corner(s, t);
      if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.s * 3), 0, 7); ctx.fillStyle = "#ffb84d"; ctx.fill(); }
    }
  }
}

function drawRings(ctx, cam, done, active, time) {
  RINGS.forEach((ring, i) => {
    const pts = [];
    for (let k = 0; k <= 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      pts.push(cam.project(ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z));
    }
    if (pts.some((p) => !p)) return;
    const isActive = i === active, isDone = done.has(i);
    const pulse = isActive ? 1 + Math.sin(time * 4) * 0.16 : 1;
    ctx.beginPath();
    pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = isDone ? "rgba(120,255,190,.75)" : isActive ? "#ffd166" : "rgba(255,209,102,.45)";
    ctx.lineWidth = Math.max(2, pts[0].s * 7 * pulse);
    ctx.shadowColor = isActive ? "#ffb84d" : "transparent"; ctx.shadowBlur = isActive ? 22 : 0;
    ctx.stroke(); ctx.shadowBlur = 0;
    const top = pts[9];
    if (isActive && top) {
      ctx.font = "800 15px system-ui,sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "#fff3cf";
      ctx.fillText(`${ring.label} · ${i + 1}/8`, top.x, top.y - 14);
      // Beacon column so the next ring reads from kilometres away.
      const foot = cam.project(ring.x, 0, ring.z);
      if (foot) {
        ctx.strokeStyle = "rgba(255,209,102,.35)"; ctx.lineWidth = 3; ctx.setLineDash([8, 10]);
        ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(foot.x, foot.y); ctx.stroke(); ctx.setLineDash([]);
      }
    }
  });
}

function drawScenery(ctx, cam, scenery, time) {
  for (const boat of scenery.boats) {
    const p = cam.project(boat.x, 4, boat.z);
    if (!p || p.d > 9000) continue;
    const s = Math.max(2, p.s * 26);
    ctx.fillStyle = "#7a3b2e";
    ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x + s * 0.6, p.y + s * 0.4); ctx.lineTo(p.x - s * 0.6, p.y + s * 0.4); ctx.fill();
    if (boat.sail) {
      ctx.fillStyle = "#fff6e0";
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.7); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + s * 0.9, p.y); ctx.fill();
    }
  }
  for (const house of scenery.houses) {
    const p = cam.project(house.x, house.y + 12, house.z);
    if (!p || p.d > 7000) continue;
    const s = Math.min(30, Math.max(1.5, p.s * house.w));
    ctx.fillStyle = "#8a5a3b"; ctx.fillRect(p.x - s / 2, p.y - s * 0.5, s, s * 0.55);
    ctx.fillStyle = "#b3402f";
    ctx.beginPath(); ctx.moveTo(p.x - s * 0.65, p.y - s * 0.5); ctx.lineTo(p.x, p.y - s); ctx.lineTo(p.x + s * 0.65, p.y - s * 0.5); ctx.fill();
    if (house.lit) { ctx.fillStyle = "#ffd166"; ctx.fillRect(p.x - 2, p.y - s * 0.34, 4, 4); }
  }
  ctx.strokeStyle = "rgba(20,80,44,.85)";
  for (const palm of scenery.palms) {
    const p = cam.project(palm.x, palm.y, palm.z);
    if (!p || p.d > 4200) continue;
    const s = Math.min(34, Math.max(2, p.s * 24 * palm.s));
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + palm.lean * s, p.y - s * 0.7, p.x + palm.lean * s * 1.6, p.y - s);
    ctx.stroke();
    ctx.beginPath();
    for (let k = -2; k <= 2; k++) {
      ctx.moveTo(p.x + palm.lean * s * 1.6, p.y - s);
      ctx.quadraticCurveTo(p.x + k * s * 0.5, p.y - s * 1.35, p.x + k * s * 0.75, p.y - s * 0.95);
    }
    ctx.stroke();
  }
  for (const cloud of scenery.clouds) {
    const p = cam.project(cloud.x, cloud.y, cloud.z);
    if (!p || p.d > 14000) continue;
    const s = Math.min(230, p.s * cloud.s * 0.72);
    ctx.fillStyle = "rgba(255,240,224,.78)";
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.45, 0.1, 0.36], [0.45, 0.08, 0.4], [0.1, -0.22, 0.38]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.42, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = "rgba(255,190,140,.35)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.16, s * 0.52, s * 0.14, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "rgba(10,40,55,.8)"; ctx.lineWidth = 2;
  for (const bird of scenery.birds) {
    const bx = bird.x + Math.sin(time * 0.22 + bird.p) * 260;
    const p = cam.project(bx, bird.y + Math.sin(time + bird.p) * 14, bird.z);
    if (!p || p.d > 6000) continue;
    const s = Math.max(3, p.s * 16), flap = Math.sin(time * 9 + bird.p) * s * 0.45;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap); ctx.quadraticCurveTo(p.x, p.y + s * 0.3, p.x + s, p.y - flap);
    ctx.stroke();
  }
}

export function drawPlaneChase(ctx, w, h, plane, time) {
  const cx = w / 2, cy = h * 0.67 - plane.pitch * 90;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(plane.roll * 0.72);
  ctx.scale(0.8, 0.8);
  // Contrails off the wingtips when pulling hard.
  if (Math.abs(plane.roll) > 0.25 || plane.pitch > 0.3) {
    ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 5; ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 252, 26);
      ctx.quadraticCurveTo(s * 300, 96, s * 268, 190); ctx.stroke();
    }
  }
  // Main wing, coral with cream tips and a teal stripe.
  const wing = ctx.createLinearGradient(-260, 0, 260, 0);
  wing.addColorStop(0, "#f4e3c2"); wing.addColorStop(0.16, "#e4572e");
  wing.addColorStop(0.5, "#c93b22"); wing.addColorStop(0.84, "#e4572e"); wing.addColorStop(1, "#f4e3c2");
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-262, 34); ctx.quadraticCurveTo(-120, 2, -34, 8); ctx.lineTo(34, 8);
  ctx.quadraticCurveTo(120, 2, 262, 34); ctx.lineTo(246, 58);
  ctx.quadraticCurveTo(110, 40, 30, 44); ctx.lineTo(-30, 44);
  ctx.quadraticCurveTo(-110, 40, -246, 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#177e89"; ctx.fillRect(-238, 40, 476, 7);
  // Tailplane and fin with the Tideline wave mark.
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.moveTo(-96, 118); ctx.lineTo(96, 118); ctx.lineTo(78, 140); ctx.lineTo(-78, 140); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, 44); ctx.quadraticCurveTo(4, -6, 26, 22); ctx.lineTo(16, 118); ctx.lineTo(-14, 118); ctx.closePath();
  ctx.fillStyle = "#f4e3c2"; ctx.fill();
  ctx.strokeStyle = "#177e89"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-4, 66); ctx.quadraticCurveTo(8, 54, 18, 66); ctx.stroke();
  // Fuselage, seen from behind-above.
  const body = ctx.createLinearGradient(0, -70, 0, 140);
  body.addColorStop(0, "#f7e8c8"); body.addColorStop(0.55, "#e4572e"); body.addColorStop(1, "#a52f1b");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -84); ctx.quadraticCurveTo(30, -50, 30, 20);
  ctx.quadraticCurveTo(28, 92, 12, 132); ctx.lineTo(-12, 132);
  ctx.quadraticCurveTo(-28, 92, -30, 20); ctx.quadraticCurveTo(-30, -50, 0, -84);
  ctx.fill();
  ctx.fillStyle = "#177e89"; ctx.fillRect(-29, 52, 58, 10);
  // Canopy glass with dawn reflection, pilot silhouette inside.
  const glass = ctx.createLinearGradient(0, -66, 0, 8);
  glass.addColorStop(0, "#bfeef2"); glass.addColorStop(0.5, "#2a7d9b"); glass.addColorStop(1, "#123a5e");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -28, 21, 40, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(20,30,40,.75)";
  ctx.beginPath(); ctx.arc(0, -18, 11, 0, 7); ctx.fill();
  ctx.fillRect(-13, -8, 26, 22);
  ctx.fillStyle = "rgba(255,255,255,.65)";
  ctx.beginPath(); ctx.ellipse(-8, -48, 5, 17, 0.35, 0, 7); ctx.fill();
  // Propeller blur and spinner, ahead of the nose.
  ctx.save(); ctx.translate(0, -92); ctx.rotate(plane.prop);
  ctx.fillStyle = "rgba(30,36,44,.22)";
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 9, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, 9, 62, 0, 0, 7); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -92, 11, 0, 7); ctx.fillStyle = "#ffd166"; ctx.fill();
  // Fixed gear, mail sack, navigation lights.
  ctx.strokeStyle = "#33414a"; ctx.lineWidth = 7;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 22, 62); ctx.lineTo(s * 52, 104); ctx.stroke(); }
  ctx.fillStyle = "#22282e";
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 56, 112, 13, 19, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#8a5a3b"; ctx.beginPath(); ctx.roundRect(-17, 78, 34, 30, 8); ctx.fill();
  ctx.fillStyle = "#ffe9c4"; ctx.font = "800 11px system-ui,sans-serif"; ctx.textAlign = "center";
  ctx.fillText("MAIL", 0, 97);
  const blink = Math.sin(time * 6) > 0;
  ctx.fillStyle = "#ff4444"; ctx.beginPath(); ctx.arc(-258, 44, blink ? 7 : 4, 0, 7); ctx.fill();
  ctx.fillStyle = "#33ff88"; ctx.beginPath(); ctx.arc(258, 44, blink ? 7 : 4, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawCockpit(ctx, w, h, plane) {
  // Nose and prop ahead, then the lit instrument panel across the bottom.
  ctx.fillStyle = "#c93b22";
  ctx.beginPath(); ctx.moveTo(w * 0.38, h); ctx.quadraticCurveTo(w / 2, h * 0.58, w * 0.62, h); ctx.fill();
  ctx.fillStyle = "#f4e3c2"; ctx.fillRect(w * 0.47, h * 0.72, w * 0.06, h * 0.28);
  ctx.save(); ctx.translate(w / 2, h * 0.62); ctx.rotate(plane.prop);
  ctx.fillStyle = "rgba(30,36,44,.18)";
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.115, 11, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, 11, w * 0.115, 0, 0, 7); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(w / 2, h * 0.62, 13, 0, 7); ctx.fillStyle = "#ffd166"; ctx.fill();
  const panelY = h * 0.765;
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, "#2b2118"); panel.addColorStop(1, "#17110c");
  ctx.fillStyle = panel;
  ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, panelY + 30);
  ctx.quadraticCurveTo(w / 2, panelY - 42, w, panelY + 30); ctx.lineTo(w, h); ctx.fill();
  ctx.strokeStyle = "#8a5a3b"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, panelY + 30); ctx.quadraticCurveTo(w / 2, panelY - 42, w, panelY + 30); ctx.stroke();
  const gauges = [
    ["ALT", plane.y / 1400], ["SPD", plane.speed / 96], ["HDG", ((plane.heading % 6.28) + 6.28) / 6.28],
    ["FUEL", plane.fuel / 100], ["HULL", plane.hull / 100], ["THR", plane.throttle],
  ];
  gauges.forEach(([label, frac], i) => {
    const gx = w * (0.39 + i * 0.084), gy = panelY + h * 0.088, r = Math.min(40, w * 0.033);
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fillStyle = "#0d1b24"; ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * 0.75 + k * Math.PI * 1.5 / 10;
      ctx.strokeStyle = "#ffe9c4"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78);
      ctx.lineTo(gx + Math.cos(a) * r * 0.92, gy + Math.sin(a) * r * 0.92); ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = "#ff7a4d"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(a) * r * 0.8, gy + Math.sin(a) * r * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(gx, gy, 5, 0, 7); ctx.fillStyle = "#ffd166"; ctx.fill();
    ctx.fillStyle = "#ffe9c4"; ctx.font = "800 13px system-ui,sans-serif"; ctx.textAlign = "center";
    ctx.fillText(label, gx, gy + r + 17);
  });
  // Windshield frame pillars.
  ctx.strokeStyle = "rgba(23,17,12,.92)"; ctx.lineWidth = 22;
  ctx.beginPath(); ctx.moveTo(6, h); ctx.lineTo(w * 0.1, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w - 6, h); ctx.lineTo(w * 0.9, 0); ctx.stroke();
  ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(w * 0.1, 4); ctx.lineTo(w * 0.9, 4); ctx.stroke();
}

export function drawScene(ctx, w, h, state) {
  const cam = makeCamera(state.plane, state.camera, w, h, state.time);
  drawSky(ctx, w, h, cam, state.time);
  drawSeaGrid(ctx, cam);
  drawIsles(ctx, cam, state.time);
  drawRunways(ctx, cam);
  drawScenery(ctx, cam, state.scenery, state.time);
  drawRings(ctx, cam, state.ringsDone, state.activeRing, state.time);
  // Thermal columns: rising spiral motes over the warm water.
  ctx.fillStyle = "rgba(255,236,190,.65)";
  for (const t of state.thermals) {
    for (let i = 0; i < 9; i++) {
      const ph = (state.time * 0.16 + i / 9) % 1;
      const p = cam.project(t.x + Math.cos(ph * 12 + i) * 90, ph * 780, t.z + Math.sin(ph * 12 + i) * 90);
      if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.5, p.s * 7), 0, 7); ctx.fill(); }
    }
  }
  if (state.camera === "cockpit") drawCockpit(ctx, w, h, state.plane);
  else drawPlaneChase(ctx, w, h, state.plane, state.time);
  // Soft vignette keeps the eye on the aircraft and the ring ahead.
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(4,20,30,.38)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  return cam;
}

export { terrainHeight };
