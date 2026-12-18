import * as T from "three";
import {
  occlusion,
  cull,
  scene,
  V,
  S,
  pi,
  open,
  blocks,
  lamps,
  lights,
  targets,
  photos,
  special,
  fans,
  loaded,
} from "./world.js";
const $ = (s) => document.getElementById(s);
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
document.body.prepend(renderer.domElement);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
const cam = new T.PerspectiveCamera(68, 1, 0.038, 42);
let scale = 1;
function size() {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, Math.sqrt(1900000 / innerWidth / innerHeight)) *
      scale,
  );
  renderer.setSize(innerWidth, innerHeight, false);
}
size();
addEventListener("resize", size);
const pos = new V(4 * S, 1.56, 7 * S + 0.58);
let yaw = 0,
  pitch = -0.058,
  stage = 0,
  aim = false,
  active = false,
  t = 0;
function draw(dt) {
  cam.position.copy(pos);
  cam.rotation.set(pitch, yaw, 0, "YXZ");
  for (let f of fans) f.rotation.y = t * 0.66;
  cam.updateMatrixWorld();
  cull(pos, cam);
  renderer.render(scene, cam);
}
import { audio, step, click, memory, spatial } from "./sound.js";
const mobile = matchMedia("(pointer:coarse)").matches;
const keys = new Set(),
  joy = { x: 0, y: 0 },
  forward = new V(),
  temp = new V(),
  speed = new V();
const hints = [
  "Avvicinati alla foto della bambina in fondo al corridoio.",
  "Cerca il televisore. Segui il fruscio.",
  "Trova il telefono che squilla.",
  "Cerca la porta fra il televisore e il telefono.",
  "Scegli la porta o torna alla foto delle sorelle.",
];
const lines = [
  "« Mia madre giura che ero figlia unica. »",
  "« Eppure eravamo in due. »\nDa sinistra arriva il fruscio di un televisore.",
  "« Quella sera squillò il telefono. »\nQualcuno sta chiamando dall’altra parte della casa.",
  "« Non aprire se non ti riconosce. »\nQualcuno bussa, a metà strada fra i due apparecchi.",
  "« Se esci, di me non resterà niente. »\nAttraversa la porta o torna a fotografarci insieme.",
];
let until = 0,
  guide = 0,
  walk = 0,
  cool = 0,
  ended = false,
  ghost = false,
  started = false,
  drag = null,
  stick = null,
  look = null,
  secret = false;
const start = $("start"),
  menu = $("menu"),
  caption = $("caption"),
  hint = $("hint"),
  lens = $("lens");
const saveKey = "fuori-orario-cap1-v1";
function save() {
  try {
    localStorage.setItem(
      saveKey,
      JSON.stringify({ stage, x: pos.x, z: pos.z, yaw, pitch, secret }),
    );
  } catch {}
}
function clear() {
  try {
    localStorage.removeItem(saveKey);
  } catch {}
}
try {
  let s = JSON.parse(localStorage.getItem(saveKey));
  if (
    s &&
    Number.isInteger(s.stage) &&
    s.stage >= 0 &&
    s.stage <= 4 &&
    free(s.x, s.z)
  ) {
    stage = s.stage;
    pos.set(s.x, 1.56, s.z);
    yaw = s.yaw;
    pitch = s.pitch;
    secret = !!s.secret;
    started = true;
  }
} catch {}
function say(text, seconds = 5) {
  caption.textContent = text;
  until = t + seconds;
}
function setAim(v) {
  aim = v;
  lens.hidden = !v;
  $("aim").textContent = v ? "Abbassa" : "Mirino";
}
function pause() {
  if (!active) return;
  active = false;
  audio(false);
  setAim(false);
  keys.clear();
  joy.x = joy.y = 0;
  drag = stick = look = null;
  $("touch").hidden = true;
  caption.textContent = hint.textContent = "";
  menu.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
  if (!ended) {
    save();
    $("desc").textContent = hints[stage];
    start.textContent = "Riprendi";
    $("reset").hidden = false;
  }
}
function end(which) {
  ended = true;
  pause();
  clear();
  $("kicker").textContent =
    "La seconda figlia   /   Finale " + ["I", "II", "III"][which];
  $("title").textContent = [
    "Figlia unica",
    "Due sorelle",
    "Dietro l’obiettivo",
  ][which];
  $("desc").textContent = [
    "Sulla spiaggia c’è una bambina sola.\nMia madre gira la foto. Dietro, nella sua grafia, due nomi. Il mio è cancellato.",
    "Resto qui con lei.\nOgni agosto, per un istante, qualcuno apre l’album e ci lascia vedere il mare.",
    "Sviluppo l’ultimo negativo. La donna dietro di noi ha la mia faccia.\nOra ricordo chi ha scattato la foto.",
  ][which];
  start.textContent = "Rigioca";
  $("reset").hidden = true;
  $("keys").textContent = "Fine del primo capitolo   ·   Fuori Orario";
}
start.onclick = () => {
  if (ended) {
    location.reload();
    return;
  }
  active = started = true;
  menu.hidden = true;
  $("touch").hidden = !mobile;
  if (!mobile)
    try {
      document.body.requestPointerLock()?.catch(() => {});
    } catch {}
  audio(true);
  say(lines[stage], 6);
  cool = t + 0.3;
};
$("reset").onclick = () => {
  clear();
  location.reload();
};
$("keys").textContent = mobile
  ? "Trascina per guardarti intorno. Usa il cerchio per camminare. Consigliati cuffie e schermo orizzontale."
  : "WASD o frecce · cammina     Mouse · guarda\nF o tasto destro · mirino     Clic · scatta\nH · indizio     Esc · pausa      Consigliate le cuffie";
$("keys").style.whiteSpace = "pre-line";
function help() {
  guide = t + 12;
  say(hints[stage], 4);
}
function turn(x, y) {
  let k = aim ? 0.00135 : 0.00235;
  yaw -= x * k;
  pitch = T.MathUtils.clamp(pitch - y * k, -1.45, 1.45);
}
addEventListener("keydown", (e) => {
  if (!active || e.repeat) return;
  keys.add(e.code);
  if (e.code === "Escape" || e.code === "KeyP") pause();
  if (e.code === "KeyH") help();
  if (e.code === "KeyF") setAim(!aim);
  if (e.code === "Space" || e.code === "KeyE") {
    e.preventDefault();
    shoot();
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement && !mobile) pause();
});
addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("mousedown", (e) => {
  if (!active || mobile) return;
  if (e.button === 2) setAim(!aim);
  if (e.button === 0) {
    if (document.pointerLockElement) shoot();
    else drag = [e.clientX, e.clientY];
  }
});
addEventListener("mouseup", (e) => {
  if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 4) shoot();
  drag = null;
});
addEventListener("mousemove", (e) => {
  if (active && (document.pointerLockElement || drag))
    turn(e.movementX, e.movementY);
});
$("aim").onclick = () => setAim(!aim);
$("pause").onclick = pause;
$("snap").onclick = () => shoot();
$("help").onclick = help;
$("touch").onpointerdown = (e) => {
  if (e.target.closest("button")) return;
  if (e.target.closest("#stick")) stick = e.pointerId;
  else look = [e.pointerId, e.clientX, e.clientY];
  $("touch").setPointerCapture(e.pointerId);
};
$("touch").onpointermove = (e) => {
  if (e.pointerId === stick) {
    let r = $("stick").getBoundingClientRect(),
      x = e.clientX - r.left - 46,
      y = e.clientY - r.top - 46,
      d = Math.max(32, Math.hypot(x, y));
    joy.x = x / d;
    joy.y = y / d;
    $("stick").firstChild.style.transform =
      "translate(" + joy.x * 32 + "px," + joy.y * 32 + "px)";
  } else if (look && look[0] === e.pointerId) {
    turn((e.clientX - look[1]) * 2.4, (e.clientY - look[2]) * 2.4);
    look = [e.pointerId, e.clientX, e.clientY];
  }
};
$("touch").onpointercancel = $("touch").onpointerup = (e) => {
  if (e.pointerId === stick) {
    joy.x = joy.y = 0;
    stick = null;
    $("stick").firstChild.style.transform = "";
  }
  if (look && look[0] === e.pointerId) look = null;
};
function free(x, z) {
  for (let a of [-0.26, 0.26])
    for (let b of [-0.26, 0.26])
      if (!open(Math.round((x + a) / S), Math.round((z + b) / S))) return false;
  return !blocks.some(
    ([u, v, w, h]) => Math.abs(x - u) < w + 0.25 && Math.abs(z - v) < h + 0.25,
  );
}
function move(dt) {
  let x =
    joy.x +
    Number(keys.has("KeyD")) +
    Number(keys.has("ArrowRight")) -
    Number(keys.has("KeyA")) -
    Number(keys.has("ArrowLeft"));
  let z =
    joy.y +
    Number(keys.has("KeyS")) +
    Number(keys.has("ArrowDown")) -
    Number(keys.has("KeyW")) -
    Number(keys.has("ArrowUp"));
  if (keys.has("KeyJ")) turn(-650 * dt, 0);
  if (keys.has("KeyL")) turn(650 * dt, 0);
  temp
    .set(x, 0, z)
    .clampLength(0, 1)
    .applyAxisAngle(new V(0, 1, 0), yaw)
    .multiplyScalar(aim ? 0.82 : 1.88);
  speed.lerp(temp, 1 - Math.exp(-dt * 12));
  let dx = speed.x * dt,
    dz = speed.z * dt;
  if (!free(pos.x + dx, pos.z)) dx = 0;
  if (!free(pos.x, pos.z + dz)) dz = 0;
  pos.x += dx;
  pos.z += dz;
  let prev = walk;
  walk += Math.hypot(dx, dz);
  if (Math.floor(prev / 0.78) != Math.floor(walk / 0.78))
    step(Math.floor(walk / 0.78) % 2 ? 1 : -1);
  pos.y =
    1.56 +
    Math.sin(t * 1.35) * 0.005 +
    Math.sin((walk * pi) / 0.39) * 0.014 * Math.min(speed.length(), 1);
  cam.fov = T.MathUtils.lerp(
    cam.fov,
    (aim ? 43 : 68) + (cam.aspect < 0.9 ? 12 : 0),
    1 - Math.exp(-dt * 16),
  );
  cam.updateProjectionMatrix();
}
function visible(p) {
  let steps = Math.ceil(pos.distanceTo(p) * 8);
  for (let i = 1; i < steps; i++)
    if (
      !open(
        Math.round(T.MathUtils.lerp(pos.x, p.x, i / steps) / S),
        Math.round(T.MathUtils.lerp(pos.z, p.z, i / steps) / S),
      )
    )
      return false;
  return true;
}
function focused() {
  forward.set(0, 0, -1).applyEuler(new T.Euler(pitch, yaw, 0, "YXZ"));
  return targets.findIndex((o) => {
    let v = o.pos.clone().sub(pos),
      d = v.length();
    return (
      d < 4.2 &&
      v.dot(o.dir) < -0.15 &&
      v.dot(forward) > 0 &&
      v.cross(forward).length() < 0.39 + d * 0.041 &&
      visible(o.pos)
    );
  });
}
function shoot() {
  if (!active || t < cool) return;
  if (!aim) {
    setAim(true);
    return;
  }
  let i = focused();
  click();
  cool = t + 0.91;
  let flash = $("flash");
  flash.animate([{ opacity: 0.87 }, { opacity: 0 }], { duration: 570 });
  if (
    ghost &&
    special.figure.visible &&
    temp
      .copy(special.figure.position)
      .add(new V(0, 1.34, 0))
      .sub(pos)
      .normalize()
      .dot(forward) > 0.986
  ) {
    secret = true;
    ghost = false;
    say("« Chi teneva la macchina fotografica? »");
    save();
    return;
  }
  if (stage === 4 && (i === 0 || i === 3)) {
    end(i === 3 ? 0 : secret ? 2 : 1);
    return;
  }
  if (i !== stage) {
    say(
      i < 0
        ? "Il negativo è vuoto. Avvicinati e centra il soggetto."
        : i < stage
          ? "Questo ricordo è già sulla pellicola."
          : "« Prima devo ricordare altro. »",
      3,
    );
    return;
  }
  stage++;
  memory(stage);
  guide = 0;
  setAim(false);
  say(lines[stage], 7);
  save();
  if (stage === 3)
    $("grain").animate(
      [
        { backgroundColor: "#0000" },
        { backgroundColor: "#000f", offset: 0.19 },
        { backgroundColor: "#000c", offset: 0.74 },
        { backgroundColor: "#0000" },
      ],
      { duration: 1920, delay: 345 },
    );
  if (stage === 1 || stage === 3) {
    ghost = true;
    special.figure.position.set(
      stage === 1 ? S * 0.53 : 4.85 * S,
      0,
      stage === 1 ? 4 * S : S,
    );
  }
}
function direction() {
  let dest = targets[Math.min(3, stage)].pos;
  let x = Math.round(pos.x / S),
    z = Math.round(pos.z / S),
    q = [[x, z, []]],
    seen = new Set();
  while (q.length) {
    let [a, b, path] = q.shift(),
      id = a + "," + b;
    if (seen.has(id) || !open(a, b)) continue;
    seen.add(id);
    if (a === Math.round(dest.x / S) && b === Math.round(dest.z / S)) {
      let next = path[0] || dest;
      if (path.length > 1 && visible(path[1])) next = path[1];
      let angle = Math.atan2(next.x - pos.x, pos.z - next.z) + yaw;
      return ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
        ((Math.round((angle * 4) / pi) % 8) + 8) % 8
      ];
    }
    for (let [u, v] of [
      [a + 1, b],
      [a - 1, b],
      [a, b + 1],
      [a, b - 1],
    ])
      q.push([u, v, [...path, new V(u * S, 1.5, v * S)]]);
  }
  return "";
}
let tv = special.tv.material,
  alt = tv.clone();
alt.map = alt.emissiveMap = photos[5].map;
function game(dt) {
  t += dt;
  move(dt);
  let i = focused(),
    correct = i === stage || (stage === 4 && (i === 0 || i === 3));
  let goal = targets[Math.min(stage, 3)],
    v = goal.pos.clone().sub(pos);
  spatial(t, stage, Math.sin(Math.atan2(v.x, -v.z) + yaw), v.length());
  if (ghost && special.figure.position.distanceTo(pos) < 4.4) {
    ghost = false;
    memory(3);
  }
  special.figure.visible = ghost && aim && visible(special.figure.position);
  special.receiver.position.y = T.MathUtils.lerp(
    special.receiver.position.y,
    aim && stage === 2 ? 0.069 : 0,
    1 - Math.exp(-7 * dt),
  );
  special.receiver.rotation.z = special.receiver.position.y * 3;
  if (stage === 4 && pos.distanceTo(targets[3].pos) < 0.73 && t > cool) {
    end(0);
    return;
  }
  special.pic.material = photos[aim || stage > 0 ? 4 : 8];
  special.tv.material = (aim && stage >= 1) || stage >= 2 ? alt : tv;
  special.tv.material.emissiveIntensity =
    0.9 + 0.1 * Math.sin(t * 32) + 0.06 * Math.random();
  special.door.visible = stage >= 4 || (aim && stage === 3);
  if (t > until && caption.textContent) caption.textContent = "";
  $("film").textContent = "ASA 400   /   " + String(stage + 1).padStart(2, "0");
  $("focus").textContent = correct ? "◆  " + targets[i].name : "";
  hint.textContent =
    t < guide
      ? direction() + "   " + goal.name
      : aim
        ? correct
          ? mobile
            ? "Scatta"
            : "Clic per scattare"
          : "Centra il soggetto nel mirino"
        : i >= 0 && correct
          ? mobile
            ? "Usa il mirino"
            : "F  ·  Guarda nel mirino"
          : t < 10 || t - until > 12
            ? mobile
              ? "?  ·  Indizio"
              : "H  ·  Indizio     F  ·  Mirino"
            : "";
}
let last = 0,
  count = 0,
  elapsed = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let delta = (now - last) / 1000;
  if (!active && (ended || document.hidden || delta < 0.083)) return;
  last = now;
  let dt = Math.min(0.09, delta);
  if (active) {
    game(dt);
    count++;
    elapsed += delta;
    if (count >= 55) {
      let fps = count / elapsed,
        old = scale;
      if (fps < 42) scale = Math.max(0.56, scale - 0.1);
      else if (fps > 58) scale = Math.min(1, scale + 0.04);
      if (old !== scale) size();
      count = elapsed = 0;
    }
  } else if (!started) t += dt;
  draw(dt);
}
try {
  let [ok] = await Promise.all([loaded, occlusion()]);
  if (!ok) throw Error("Materiali non disponibili");
  special.door.visible = stage >= 4;
  special.pic.material = photos[stage ? 4 : 8];
  draw(0);
  requestAnimationFrame(loop);
  start.disabled = false;
  start.textContent = started ? "Continua" : "Entra in casa";
  $("reset").hidden = !started;
} catch (e) {
  console.error(e.stack);
  start.textContent = "Ricarica la pagina";
  start.disabled = false;
  start.onclick = () => location.reload();
}
