// HUD: compass tape, altitude / speed / heading readouts, artificial horizon,
// mission card, fuel and hull bars, minimap and the target bearing arrow.
import { KNOTS, headingDegrees } from "./flight.js";
import { ISLES, RINGS } from "./world.js";

function card(ctx, x, y, w, h) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = "rgba(6,32,44,.72)"; ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,.55)"; ctx.lineWidth = 1.5; ctx.stroke();
}
function label(ctx, text, x, y, size = 12, color = "#9fd8dc", align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px system-ui,sans-serif`;
  ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function bar(ctx, x, y, w, frac, color) {
  ctx.beginPath(); ctx.roundRect(x, y, w, 10, 5); ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fill();
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * Math.min(1, frac)), 10, 5);
  ctx.fillStyle = color; ctx.fill();
}

export function drawHud(ctx, w, h, game) {
  const p = game.plane;
  // Title block, top left.
  card(ctx, 18, 16, 318, 86);
  label(ctx, "TIDELINE", 36, 48, 30, "#ffd166", "left", 900);
  label(ctx, "MONSOON MAIL PILOT", 37, 70, 12, "#ffe9c4");
  label(ctx, `SCORE ${game.score} · COINS ${game.coins}`, 37, 90, 13, "#9fd8dc");

  // Mission card, top right.
  const m = game.mission;
  card(ctx, w - 356, 16, 338, 104);
  label(ctx, m.title.toUpperCase(), w - 338, 44, 17, "#ffd166", "left", 900);
  wrap(ctx, m.goal, w - 338, 66, 304, 15);
  label(ctx, game.objectiveText, w - 338, 106, 14, "#8ff0c8", "left", 800);

  // Compass tape across the top centre.
  const hdg = headingDegrees(p);
  card(ctx, w / 2 - 190, 16, 380, 46);
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = w / 2 + d * 2.9;
    const name = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" }[deg];
    label(ctx, name || String(deg).padStart(3, "0"), x, 46, name ? 16 : 11, name ? "#ffd166" : "#cfe8e4", "center", 800);
  }
  ctx.fillStyle = "#ff7a4d";
  ctx.beginPath(); ctx.moveTo(w / 2 - 8, 18); ctx.lineTo(w / 2 + 8, 18); ctx.lineTo(w / 2, 30); ctx.fill();

  // Big flight readouts, left and right of the aircraft.
  readout(ctx, 18, h * 0.34, "ALTITUDE", `${Math.round(p.y)} m`, p.y < 120 ? "#ff9a7a" : "#fff3cf");
  readout(ctx, 18, h * 0.34 + 92, "AIRSPEED", `${Math.round(p.speed * KNOTS)} kt`, p.stalled ? "#ff6b5e" : "#fff3cf");
  readout(ctx, w - 196, h * 0.34, "HEADING", `${String(hdg).padStart(3, "0")}°`, "#fff3cf");
  readout(ctx, w - 196, h * 0.34 + 92, "CLIMB", `${p.vy >= 0 ? "+" : ""}${p.vy.toFixed(1)} m/s`, p.thermal > 2 ? "#8ff0c8" : "#fff3cf");

  // Artificial horizon, bottom centre-left.
  drawHorizon(ctx, 368, h - 104, 56, p);
  // Throttle / fuel / hull stack, bottom left.
  card(ctx, 18, h - 150, 252, 132);
  label(ctx, `THROTTLE ${Math.round(p.throttle * 100)}%`, 36, h - 122, 13, "#ffe9c4");
  bar(ctx, 36, h - 114, 216, p.throttle, "#ffb84d");
  label(ctx, `FUEL ${Math.round(p.fuel)}%`, 36, h - 84, 13, p.fuel < 22 ? "#ff9a7a" : "#ffe9c4");
  bar(ctx, 36, h - 76, 216, p.fuel / 100, p.fuel < 22 ? "#ff6b5e" : "#4dd0c4");
  label(ctx, `HULL ${Math.round(p.hull)}%`, 36, h - 46, 13, "#ffe9c4");
  bar(ctx, 36, h - 38, 216, p.hull / 100, p.hull < 40 ? "#ff6b5e" : "#8ff0c8");

  drawMinimap(ctx, w - 196, h - 196, 178, game);
  drawTargetArrow(ctx, w, h, game);

  // Centre reticle and warnings.
  ctx.strokeStyle = "rgba(255,243,207,.85)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.46, 17, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 34, h * 0.46); ctx.lineTo(w / 2 - 22, h * 0.46);
  ctx.moveTo(w / 2 + 22, h * 0.46); ctx.lineTo(w / 2 + 34, h * 0.46); ctx.stroke();
  if (p.stalled) banner(ctx, w, h * 0.24, "STALL — NOSE DOWN, ADD POWER", "#ff6b5e");
  else if (p.fuel <= 0) banner(ctx, w, h * 0.24, "ENGINE DRY — GLIDE TO A STRIP", "#ffb84d");
  else if (p.thermal > 2.5) banner(ctx, w, h * 0.24, `THERMAL LIFT +${p.thermal.toFixed(0)} m/s`, "#8ff0c8");
  if (game.message && game.time < game.messageUntil) banner(ctx, w, h * 0.215, game.message, "#ffd166");

  label(ctx, "Arrows pitch/bank · W/S throttle · A/D rudder · mouse steer · C camera · SPACE drop/brake · 1–6 sortie · R restart",
    w / 2 + 70, h - 12, 12, "rgba(255,233,196,.92)", "center", 700);
}

function readout(ctx, x, y, name, value, color) {
  card(ctx, x, y, 178, 80);
  label(ctx, name, x + 16, y + 27, 12, "#9fd8dc");
  label(ctx, value, x + 16, y + 62, 31, color, "left", 900);
}
function banner(ctx, w, y, text, color) {
  ctx.font = "900 24px system-ui,sans-serif"; ctx.textAlign = "center";
  const tw = ctx.measureText(text).width + 44;
  card(ctx, w / 2 - tw / 2, y - 32, tw, 46);
  ctx.fillStyle = color; ctx.fillText(text, w / 2, y);
}
function wrap(ctx, text, x, y, max, size) {
  ctx.font = `600 ${size}px system-ui,sans-serif`; ctx.fillStyle = "#eaf6f2"; ctx.textAlign = "left";
  const words = text.split(" "); let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > max) { ctx.fillText(line, x, yy); line = word; yy += size + 4; }
    else line = line ? `${line} ${word}` : word;
  }
  ctx.fillText(line, x, yy);
}
function drawHorizon(ctx, cx, cy, r, p) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-p.roll); ctx.translate(0, p.pitch * r * 1.15);
  ctx.fillStyle = "#2a7d9b"; ctx.fillRect(-r * 1.6, -r * 1.8, r * 3.2, r * 1.8);
  ctx.fillStyle = "#8a5a3b"; ctx.fillRect(-r * 1.6, 0, r * 3.2, r * 1.8);
  ctx.strokeStyle = "#fff3cf"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, 0); ctx.lineTo(r * 1.6, 0); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 9, cy); ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 9, cy); ctx.lineTo(cx + 30, cy); ctx.stroke();
  label(ctx, "ATTITUDE", cx, cy + r + 18, 11, "#9fd8dc", "center");
}
function drawMinimap(ctx, x, y, size, game) {
  card(ctx, x, y, size, size);
  const px = (wx) => x + size / 2 + wx / 15000 * size;
  const pz = (wz) => y + size - 14 - (wz + 2500) / 15500 * (size - 28);
  for (const isle of ISLES) {
    ctx.beginPath(); ctx.arc(px(isle.x), pz(isle.z), Math.max(3, isle.r / 15000 * size), 0, 7);
    ctx.fillStyle = isle.volcano ? "#b3654d" : "#3f9e6e"; ctx.fill();
  }
  RINGS.forEach((ring, i) => {
    ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), i === game.activeRing ? 6 : 4, 0, 7);
    ctx.fillStyle = game.ringsDone.has(i) ? "#8ff0c8" : "#ffd166"; ctx.fill();
  });
  const p = game.plane;
  ctx.save(); ctx.translate(px(p.x), pz(p.z)); ctx.rotate(p.heading);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.fill();
  ctx.restore();
  label(ctx, "ARCHIPELAGO CHART", x + size / 2, y + 18, 11, "#9fd8dc", "center");
}
function drawTargetArrow(ctx, w, h, game) {
  const t = game.target; if (!t) return;
  const p = game.plane;
  const bearing = Math.atan2(t.x - p.x, t.z - p.z);
  let rel = bearing - p.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const dist = Math.hypot(t.x - p.x, t.z - p.z);
  const cx = w / 2, cy = h * 0.46;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rel);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(13, -38); ctx.lineTo(-13, -38); ctx.fill();
  ctx.restore();
  label(ctx, `${t.label} · ${(dist / 1000).toFixed(1)} km`, cx, cy + 128, 15, "#fff3cf", "center", 900);
}

export function drawMenu(ctx, w, h, game) {
  ctx.fillStyle = "rgba(4,24,36,.42)"; ctx.fillRect(0, 0, w, h);
  card(ctx, w / 2 - 360, h * 0.16, 720, h * 0.62);
  label(ctx, "TIDELINE", w / 2, h * 0.16 + 74, 64, "#ffd166", "center", 900);
  label(ctx, "Monsoon Mail Pilot — six dawn sorties over twelve isles", w / 2, h * 0.16 + 108, 19, "#ffe9c4", "center", 700);
  const lines = [
    "Thread the gold mail rings, ride volcano thermals, drop the sack,",
    "thread the monsoon gates and put her down gentle at Far Post.",
    "Fuel burns, hull bends, and a slow wing stalls — fly her like she matters.",
    "",
    "ENTER / click — take off      1–6 — choose a sortie",
    "Arrows pitch & bank · W/S throttle · A/D rudder · hold mouse to steer",
    "C chase / cockpit · SPACE drop mail or brake · P pause · M mute · R restart",
  ];
  lines.forEach((line, i) => label(ctx, line, w / 2, h * 0.16 + 152 + i * 31, 17, i > 3 ? "#9fd8dc" : "#eaf6f2", "center", 650));
  label(ctx, `Sortie ready: ${game.mission.title} — ${game.mission.goal}`,
    w / 2, h * 0.16 + h * 0.62 - 28, 16, "#8ff0c8", "center", 800);
}

export function drawEnd(ctx, w, h, game) {
  ctx.fillStyle = "rgba(4,24,36,.5)"; ctx.fillRect(0, 0, w, h);
  card(ctx, w / 2 - 330, h * 0.26, 660, 300);
  const won = game.state === "won";
  label(ctx, won ? "MAIL DELIVERED" : "SORTIE OVER", w / 2, h * 0.26 + 76, 48, won ? "#8ff0c8" : "#ff9a7a", "center", 900);
  label(ctx, game.endText, w / 2, h * 0.26 + 122, 19, "#ffe9c4", "center", 700);
  label(ctx, `Score ${game.score} · Coins ${game.coins} · Rings ${game.ringsDone.size}/8 · Hull ${Math.round(game.plane.hull)}%`,
    w / 2, h * 0.26 + 166, 18, "#eaf6f2", "center", 700);
  label(ctx, "ENTER — next sortie      R — fly this one again", w / 2, h * 0.26 + 226, 17, "#9fd8dc", "center", 800);
}
