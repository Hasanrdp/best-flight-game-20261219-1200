// Keyboard and mouse: arrows fly, W/S work the throttle, mouse nudges the stick.
export function createInput(canvas) {
  const keys = new Set();
  const state = { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: false, wind: 1 };
  const pressed = [];
  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.push(e.code);
    keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  let mouseX = 0, mouseY = 0, mouseOn = false;
  canvas.addEventListener("pointermove", (e) => {
    mouseX = (e.clientX / innerWidth - 0.5) * 2;
    mouseY = (e.clientY / innerHeight - 0.5) * 2;
    mouseOn = e.buttons > 0;
  });
  canvas.addEventListener("pointerdown", () => { mouseOn = true; pressed.push("Pointer"); });
  addEventListener("pointerup", () => { mouseOn = false; });

  function read() {
    state.pitch = (keys.has("ArrowUp") ? 1 : 0) - (keys.has("ArrowDown") ? 1 : 0);
    state.roll = (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
    state.yaw = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
    state.throttle = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
    state.brake = keys.has("Space") || keys.has("KeyB");
    if (mouseOn) {
      state.roll += Math.max(-1, Math.min(1, mouseX * 1.4));
      state.pitch += Math.max(-1, Math.min(1, -mouseY * 1.2));
    }
    return state;
  }
  function drainPressed() { return pressed.splice(0, pressed.length); }
  return { read, drainPressed, keys };
}
