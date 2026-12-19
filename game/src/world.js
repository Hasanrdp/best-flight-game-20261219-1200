// The Tideline archipelago: twelve named isles, mail rings, thermals and strips.
// Coordinates are metres; x east, z north, y up. Everything is seeded, so a
// screenshot pose and a fresh sortie always meet the same sea.
export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const ISLES = [
  { name: "Port Saffron", x: 0, z: 0, r: 620, h: 120, hue: 96, strip: true, town: 26 },
  { name: "Kitefall", x: -2100, z: 2600, r: 520, h: 260, hue: 82, town: 10 },
  { name: "Volcano Ibu", x: 2400, z: 3400, r: 780, h: 640, hue: 64, volcano: true, town: 6 },
  { name: "Lantern Cay", x: -3600, z: -900, r: 430, h: 90, hue: 110, strip: true, town: 18 },
  { name: "Turtleback", x: 3300, z: -1600, r: 700, h: 210, hue: 92, town: 12 },
  { name: "Nutmeg Holm", x: 900, z: 6200, r: 560, h: 330, hue: 76, town: 14 },
  { name: "Glasswater", x: -1500, z: 8200, r: 640, h: 150, hue: 104, strip: true, town: 20 },
  { name: "The Widow", x: 5200, z: 1500, r: 460, h: 520, hue: 58, volcano: true, town: 0 },
  { name: "Pandan Reach", x: -5600, z: 4200, r: 820, h: 300, hue: 88, town: 16 },
  { name: "Salt Chapel", x: 1200, z: -4200, r: 500, h: 180, hue: 100, strip: true, town: 15 },
  { name: "Copper Reef", x: 6200, z: 5600, r: 590, h: 240, hue: 70, town: 8 },
  { name: "Far Post", x: -800, z: 11800, r: 720, h: 390, hue: 84, strip: true, town: 22 },
];

export function terrainHeight(x, z) {
  let best = 0;
  for (const isle of ISLES) {
    const d = Math.hypot(x - isle.x, z - isle.z) / isle.r;
    if (d < 1) best = Math.max(best, isle.h * Math.pow(1 - d * d, 1.35));
  }
  return best;
}

export const RINGS = [
  { x: 0, y: 260, z: 1500, r: 95, label: "Saffron Gate" },
  { x: -900, y: 340, z: 2600, r: 85, label: "Kitefall Turn" },
  { x: 700, y: 520, z: 3600, r: 90, label: "Ibu Shoulder" },
  { x: 300, y: 680, z: 5000, r: 80, label: "Monsoon Stair" },
  { x: -500, y: 560, z: 6600, r: 85, label: "Glasswater Arc" },
  { x: -1100, y: 430, z: 8200, r: 90, label: "Pandan Drift" },
  { x: -600, y: 620, z: 9800, r: 78, label: "Far Post Climb" },
  { x: -800, y: 360, z: 11100, r: 95, label: "Home Ring" },
];

export const THERMALS = [
  { x: -1400, z: 1800, r: 420, lift: 9 },
  { x: 1900, z: 3000, r: 520, lift: 13 },
  { x: -300, z: 5900, r: 460, lift: 11 },
  { x: 2600, z: 7200, r: 500, lift: 12 },
  { x: -2200, z: 10200, r: 540, lift: 14 },
];

export const RUNWAYS = ISLES.filter((i) => i.strip).map((isle, n) => ({
  name: `${isle.name} Strip`,
  x: isle.x, z: isle.z, y: terrainHeight(isle.x, isle.z) + 4,
  heading: [0.12, -0.5, 0.35, 1.1, -0.2][n] || 0,
  length: 760, width: 64,
}));

export const MISSIONS = [
  { id: "rings", title: "1 · Dawn Ring Run", goal: "Thread all 8 mail rings, north to Far Post", kind: "rings", pay: 420 },
  { id: "low", title: "2 · Lantern Low Pass", goal: "Cross Lantern Cay below 140 m at 90+ kt", kind: "lowpass", pay: 380 },
  { id: "climb", title: "3 · Ibu Thermal Climb", goal: "Ride Ibu's thermal to 1,100 m, engine under 60%", kind: "climb", pay: 510 },
  { id: "drop", title: "4 · Salt Chapel Drop", goal: "Press SPACE over Salt Chapel to drop the mail sack", kind: "drop", pay: 460 },
  { id: "storm", title: "5 · Monsoon Gate", goal: "Pass the 3 storm gates in gusting crosswind", kind: "storm", pay: 640 },
  { id: "land", title: "6 · Far Post Landing", goal: "Land on Far Post Strip under 70 kt, wings level", kind: "land", pay: 720 },
];

export function buildScenery(seed = 7) {
  const rnd = seededRandom(seed);
  const palms = [], houses = [], boats = [], clouds = [], birds = [];
  for (const isle of ISLES) {
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * isle.r * 0.92;
      const x = isle.x + Math.cos(a) * d, z = isle.z + Math.sin(a) * d;
      const y = terrainHeight(x, z);
      if (y > 14 && y < isle.h * 0.82) palms.push({ x, y, z, s: 0.7 + rnd() * 0.9, lean: rnd() - 0.5 });
    }
    for (let i = 0; i < isle.town; i++) {
      const a = rnd() * Math.PI * 2, d = isle.r * (0.35 + rnd() * 0.45);
      const x = isle.x + Math.cos(a) * d, z = isle.z + Math.sin(a) * d;
      houses.push({ x, y: terrainHeight(x, z), z, w: 22 + rnd() * 26, lit: rnd() > 0.35 });
    }
  }
  for (let i = 0; i < 26; i++) boats.push({ x: (rnd() - 0.5) * 13000, z: rnd() * 13000 - 2500, a: rnd() * 6.28, sail: rnd() > 0.4 });
  for (let i = 0; i < 70; i++) clouds.push({ x: (rnd() - 0.5) * 16000, y: 760 + rnd() * 620, z: rnd() * 15000 - 2000, s: 180 + rnd() * 420 });
  for (let i = 0; i < 40; i++) birds.push({ x: (rnd() - 0.5) * 9000, y: 240 + rnd() * 420, z: rnd() * 11000, p: rnd() * 6.28 });
  return { palms, houses, boats, clouds, birds };
}

export function nearestStrip(x, z) {
  let best = RUNWAYS[0], bd = Infinity;
  for (const strip of RUNWAYS) {
    const d = Math.hypot(x - strip.x, z - strip.z);
    if (d < bd) { bd = d; best = strip; }
  }
  return { strip: best, distance: bd };
}
