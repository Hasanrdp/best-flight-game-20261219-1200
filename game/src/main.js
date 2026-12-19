// Tideline game loop: six sorties, scoring, screenshot poses, win and loss.
// ?shot=cover|rings|cockpit|landing poses a deterministic frame for screenshots.
import { buildScenery, MISSIONS, RINGS, THERMALS, ISLES, nearestStrip } from "./world.js";
import { newPlane, stepFlight, ringPassed, KNOTS } from "./flight.js";
import { drawScene } from "./render.js";
import { drawHud, drawMenu, drawEnd } from "./hud.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const input = createInput(canvas);
const audio = createAudio();

const game = {
  plane: newPlane(), scenery: buildScenery(7), thermals: THERMALS,
  missionIndex: 0, mission: MISSIONS[0], ringsDone: new Set(), activeRing: 0,
  score: 0, coins: 0, time: 0, camera: "chase", state: "menu",
  message: "", messageUntil: 0, objectiveText: "", target: null, endText: "",
  dropped: false, stormGates: 0, prev: null,
};

function say(text, seconds = 3.2) {
  game.message = text; game.messageUntil = game.time + seconds;
}
function reset(missionIndex = game.missionIndex, keepScore = false) {
  game.missionIndex = ((missionIndex % MISSIONS.length) + MISSIONS.length) % MISSIONS.length;
  game.mission = MISSIONS[game.missionIndex];
  game.plane = newPlane();
  game.ringsDone = new Set(); game.activeRing = 0;
  game.dropped = false; game.stormGates = 0; game.endText = "";
  if (!keepScore) { game.score = 0; game.coins = 0; }
  // Each sortie starts somewhere its goal is honestly reachable.
  const p = game.plane, kind = game.mission.kind;
  if (kind === "lowpass") { p.x = -2600; p.z = -900; p.y = 210; p.heading = Math.PI / 2; }
  if (kind === "climb") { p.x = 1500; p.z = 2100; p.y = 420; p.heading = 0.5; p.throttle = 0.45; }
  if (kind === "drop") { p.x = 1200; p.z = -6200; p.y = 430; }
  if (kind === "storm") { p.x = 0; p.z = 900; p.y = 520; }
  if (kind === "land") { p.x = -800; p.z = 9800; p.y = 560; p.speed = 44; }
  updateObjective();
}
function finish(won, text) {
  game.state = won ? "won" : "lost"; game.endText = text;
  if (won) { game.score += game.mission.pay; game.coins += Math.round(game.mission.pay / 10); }
  audio.chime(won);
}
function updateObjective() {
  const p = game.plane, kind = game.mission.kind;
  if (kind === "rings") {
    const ring = RINGS[game.activeRing];
    game.target = ring ? { x: ring.x, z: ring.z, label: ring.label } : null;
    game.objectiveText = `Rings ${game.ringsDone.size}/8 · next: ${ring ? ring.label : "done"}`;
  } else if (kind === "lowpass") {
    game.target = { x: -3600, z: -900, label: "Lantern Cay" };
    game.objectiveText = `Alt ${Math.round(p.y)} m · ${Math.round(p.speed * KNOTS)} kt — need <140 m, 90+ kt`;
  } else if (kind === "climb") {
    game.target = { x: 1900, z: 3000, label: "Ibu Thermal" };
    game.objectiveText = `Alt ${Math.round(p.y)} / 1100 m · throttle ${Math.round(p.throttle * 100)}%`;
  } else if (kind === "drop") {
    game.target = { x: 1200, z: -4200, label: "Salt Chapel" };
    game.objectiveText = game.dropped ? "Sack away — watch it fall" : "SPACE over the chapel drops the sack";
  } else if (kind === "storm") {
    const gate = RINGS[2 + game.stormGates];
    game.target = gate ? { x: gate.x, z: gate.z, label: "Storm Gate" } : null;
    game.objectiveText = `Storm gates ${game.stormGates}/3 · crosswind gusting`;
  } else {
    const { strip, distance } = nearestStrip(p.x, p.z);
    game.target = { x: -800, z: 11800, label: "Far Post Strip" };
    game.objectiveText = `${strip.name} ${(distance / 1000).toFixed(1)} km · land <70 kt, wings level`;
  }
}

function checkMission(prev) {
  const p = game.plane, kind = game.mission.kind;
  if (p.crashed) return finish(false, p.hull <= 20 ? "The sea took her. The mail is damp, the pilot is furious." : "A hard arrival. She will fly again after the hammer work.");
  if (kind === "rings" || kind === "storm") {
    const idx = kind === "rings" ? game.activeRing : 2 + game.stormGates;
    const ring = RINGS[idx];
    if (ring && ringPassed(p, ring, prev)) {
      if (kind === "rings") {
        game.ringsDone.add(idx); game.activeRing++;
        game.score += 120; game.coins += 6; audio.chime(true);
        say(`${ring.label} threaded! ${game.ringsDone.size}/8`);
        if (game.ringsDone.size >= 8) return finish(true, "All eight rings threaded before the monsoon turned.");
      } else {
        game.stormGates++; game.score += 180; audio.chime(true);
        say(`Storm gate ${game.stormGates}/3 — hold her steady!`);
        if (game.stormGates >= 3) return finish(true, "Three storm gates in a crosswind. The harbour master owes you soup.");
      }
    }
  }
  if (kind === "lowpass" && Math.hypot(p.x + 3600, p.z + 900) < 620 && p.y < 140 && p.speed * KNOTS > 90)
    return finish(true, "Lantern Cay lamps blurred past at rooftop height. Textbook.");
  if (kind === "climb" && p.y >= 1100 && p.throttle < 0.6)
    return finish(true, "You rode Ibu's breath to 1,100 m and barely sipped fuel.");
  if (kind === "land" && p.landed && p.speed < 9 && Math.hypot(p.x + 800, p.z - 11800) < 700)
    return finish(true, "Far Post, gentle as a sigh. The mail is home.");
  if (p.fuel <= 0 && p.speed < 24 && !p.landed && p.y < 90)
    return finish(false, "Out of fuel and out of sky. Glide earlier next dawn.");
}

function handleKeys() {
  for (const code of input.drainPressed()) {
    if (code.startsWith("Digit")) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= 6) { reset(n - 1); game.state = "menu"; say(MISSIONS[n - 1].title); }
    }
    if (code === "Enter" || code === "Pointer") {
      audio.start();
      if (game.state === "menu") { game.state = "flying"; say(game.mission.title); }
      else if (game.state === "won" || game.state === "lost") {
        reset(game.state === "won" ? game.missionIndex + 1 : game.missionIndex, true);
        game.state = "flying";
      }
    }
    if (code === "KeyR") { reset(game.missionIndex, true); game.state = "flying"; say("Fresh sortie, same dawn."); }
    if (code === "KeyC") { game.camera = game.camera === "chase" ? "cockpit" : "chase"; say(`${game.camera} view`); }
    if (code === "KeyM") say(audio.toggleMute() ? "Sound off" : "Sound on");
    if (code === "KeyP" && game.state === "flying") game.state = "paused";
    else if (code === "KeyP" && game.state === "paused") game.state = "flying";
    if (code === "Space" && game.mission.kind === "drop" && game.state === "flying" && !game.dropped) {
      game.dropped = true;
      const d = Math.hypot(game.plane.x - 1200, game.plane.z + 4200);
      if (d < 780) finish(true, "The sack thumped onto Salt Chapel green, ribbons flying.");
      else { say("Sack away — too far from the chapel!"); audio.chime(false); game.dropped = false; }
    }
  }
}

// Deterministic poses so screenshots are real renders of this exact code.
function poseShot(name) {
  reset(0); game.state = "flying"; game.time = 14.25; game.score = 1240; game.coins = 86;
  const p = game.plane;
  if (name === "cover") {
    p.x = -980; p.y = 430; p.z = 10150; p.heading = 0.14; p.roll = -0.3; p.pitch = 0.06;
    p.speed = 54; p.throttle = 0.78; game.ringsDone = new Set([0, 1, 2, 3, 4, 5, 6]); game.activeRing = 7;
    say("Home Ring ahead — Far Post strip beyond it!");
  } else if (name === "rings") {
    p.x = 420; p.y = 560; p.z = 4050; p.heading = -0.22; p.roll = 0.42; p.pitch = 0.14;
    p.speed = 58; p.throttle = 0.84; game.ringsDone = new Set([0, 1, 2]); game.activeRing = 3;
    game.score = 1680; say("Monsoon Stair threaded — Ibu is breathing lift!");
  } else if (name === "cockpit") {
    p.x = -350; p.y = 470; p.z = 5550; p.heading = -0.14; p.roll = -0.16; p.pitch = 0.05;
    p.speed = 51; p.throttle = 0.66; game.camera = "cockpit";
    game.ringsDone = new Set([0, 1, 2, 3]); game.activeRing = 4;
    say("Glasswater Arc on the nose — instruments lit");
  } else if (name === "landing") {
    reset(5); game.state = "flying"; game.time = 22.5; game.score = 2140; game.coins = 132;
    const q = game.plane;
    q.x = -860; q.y = terrainApproach(); q.z = 10850; q.heading = 0.02; q.roll = 0.07; q.pitch = -0.05;
    q.speed = 31; q.throttle = 0.34;
    say("Far Post Strip ahead — 60 kt, wings level");
  }
  updateObjective();
  game.plane.prop = 0.7;
}
function terrainApproach() { return 470; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const w = canvas.width = Math.min(1600, innerWidth * devicePixelRatio > 1600 ? 1600 : innerWidth);
  const h = canvas.height = Math.round(w * innerHeight / innerWidth);
  if (params.has("shot")) { canvas.width = 1280; canvas.height = 720; }
  handleKeys();
  if (game.state === "flying" && !params.has("shot")) {
    game.time += dt;
    const prev = { ...game.plane };
    const controls = input.read();
    controls.wind = game.mission.kind === "storm" ? 5.2 : 1.1;
    stepFlight(game.plane, controls, dt, game.time);
    game.score += Math.round(dt * game.plane.speed * 0.12);
    checkMission(prev);
    updateObjective();
    audio.update(game.plane);
  } else if (game.state === "menu") {
    game.time += dt * 0.35;
    game.plane.heading = Math.sin(game.time * 0.12) * 0.24;
    game.plane.roll = Math.sin(game.time * 0.12) * 0.3;
    game.plane.prop += dt * 22;
    updateObjective();
  }
  drawScene(ctx, canvas.width, canvas.height, game);
  drawHud(ctx, canvas.width, canvas.height, game);
  if (game.state === "menu") drawMenu(ctx, canvas.width, canvas.height, game);
  if (game.state === "won" || game.state === "lost") drawEnd(ctx, canvas.width, canvas.height, game);
  if (game.state === "paused") {
    ctx.fillStyle = "rgba(4,24,36,.45)"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = "900 44px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#ffd166";
    ctx.fillText("PAUSED — P to fly on", canvas.width / 2, canvas.height / 2);
  }
  requestAnimationFrame(frame);
}

if (params.has("shot")) poseShot(params.get("shot"));
else reset(0);
window.__tideline = game; // handy for play-testing in the console
requestAnimationFrame(frame);
