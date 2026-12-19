// Тюрьма 3D — v0.1
// Вид от третьего лица, переключение ролей, двери, NPC, тревога.

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87a6c4);
scene.fog = new THREE.Fog(0x87a6c4, 60, 140);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// ---------- Свет ----------
scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 0.9));
const sun = new THREE.DirectionalLight(0xffffff, 1.1);
sun.position.set(30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -60;
sun.shadow.camera.right = 60;
sun.shadow.camera.top = 60;
sun.shadow.camera.bottom = -60;
scene.add(sun);

// ---------- Материалы ----------
const matGround = new THREE.MeshLambertMaterial({ color: 0x5a6b52 });
const matWall = new THREE.MeshLambertMaterial({ color: 0x9a9a9a });
const matCell = new THREE.MeshLambertMaterial({ color: 0x7d7d7d });
const matDoor = new THREE.MeshLambertMaterial({ color: 0x3f6fb5 });
const matBars = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });
const matGuard = new THREE.MeshLambertMaterial({ color: 0x1f4fa0 });
const matPrisoner = new THREE.MeshLambertMaterial({ color: 0xd06a1f });
const matPlayer = new THREE.MeshLambertMaterial({ color: 0x2fa04a });

// ---------- Земля ----------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), matGround);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---------- Коллайдеры (простые AABB) ----------
const colliders = [];
function addBox(w, h, d, x, y, z, mat, solid = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (solid) {
    colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minZ: z - d / 2, maxZ: z + d / 2,
      mesh
    });
  }
  return mesh;
}

// ---------- Территория ----------
const SIZE = 60;
const WALL_H = 5;
const WALL_T = 1;

// Внешний периметр
addBox(SIZE, WALL_H, WALL_T, 0, WALL_H / 2, -SIZE / 2, matWall);
addBox(SIZE, WALL_H, WALL_T, 0, WALL_H / 2, SIZE / 2, matWall);
addBox(WALL_T, WALL_H, SIZE, -SIZE / 2, WALL_H / 2, 0, matWall);
addBox(WALL_T, WALL_H, SIZE, SIZE / 2, WALL_H / 2, 0, matWall);

// ---------- Блок камер (слева) ----------
// Коридор вдоль оси Z, камеры по обе стороны
const blockX = -18;
const cellW = 5, cellD = 6, cellH = 4;
const doors = [];

function makeCell(z, side) {
  // side: -1 или +1 — смещение по X от коридора
  const x = blockX + side * (cellD / 2 + 0.5);
  const cell = addBox(cellD, cellH, cellW, x, cellH / 2, z, matCell, false);
  // Стены камеры (3 стороны + потолок не нужен)
  const wallT = 0.3;
  addBox(wallT, cellH, cellW, x + side * (cellD / 2), cellH / 2, z, matCell);
  addBox(cellD, cellH, wallT, x, cellH / 2, z - cellW / 2, matCell);
  addBox(cellD, cellH, wallT, x, cellH / 2, z + cellW / 2, matCell);
  // Дверь со стороны коридора
  const doorX = blockX + side * 0.5;
  const door = addBox(0.25, 3, 2, doorX, 1.5, z, matDoor);
  // Решётка поверх двери (визуал)
  for (let i = -1; i <= 1; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3, 0.1), matBars);
    bar.position.set(doorX + side * 0.15, 1.5, z + i * 0.6);
    scene.add(bar);
  }
  doors.push({ mesh: door, open: false, z, x: doorX, side });
}

// Камеры: 4 с каждой стороны
for (let i = 0; i < 4; i++) {
  const z = -12 + i * 7;
  makeCell(z, -1);
  makeCell(z, +1);
}

// Коридор между камерами (полоса) — просто визуальная разметка
addBox(3, 0.05, 32, blockX, 0.03, 2, new THREE.MeshLambertMaterial({ color: 0x6b6b6b }), false);

// ---------- Двор и здание охраны (справа) ----------
addBox(14, 6, 10, 18, 3, -14, matWall);
addBox(2, 3, 0.2, 18, 1.5, -9, matDoor); // вход
// Внутренняя перегородка
addBox(0.3, 6, 10, 18, 3, -14, matWall);

// Прожектор
const flood = new THREE.SpotLight(0xffffff, 2, 60, Math.PI / 6, 0.4);
flood.position.set(18, 10, -14);
flood.target.position.set(0, 0, 0);
scene.add(flood, flood.target);

// ---------- NPC ----------
const npcs = [];
function makeNPC(mat, x, z, role) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 1.2, 4, 8), mat);
  body.position.y = 1.1;
  body.castShadow = true;
  g.add(body);
  g.position.set(x, 0, z);
  scene.add(g);
  const npc = { group: g, role, target: new THREE.Vector3(x, 0, z), speed: role === 'guard' ? 2.5 : 1.5 };
  npcs.push(npc);
  return npc;
}

// Заключённые во дворе
const prisoners = [];
for (let i = 0; i < 8; i++) {
  const x = -8 + (i % 4) * 4;
  const z = 8 + Math.floor(i / 4) * 6;
  prisoners.push(makeNPC(matPrisoner, x, z, 'prisoner'));
}

// Охрана
const guards = [];
for (let i = 0; i < 4; i++) {
  guards.push(makeNPC(matGuard, 10 + i * 3, -6, 'guard'));
}

// ---------- Игрок ----------
const player = {
  pos: new THREE.Vector3(0, 0, 0),
  yaw: 0,
  pitch: 0.15,
  speed: 5,
  radius: 0.5,
  role: 'guard' // 'guard' | 'prisoner'
};

const playerMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 1.2, 4, 8), matPlayer);
playerMesh.position.y = 1.1;
playerMesh.castShadow = true;
scene.add(playerMesh);

// ---------- Ввод ----------
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyE') tryOpenDoor();
  if (e.code === 'KeyT') toggleAlarm();
  if (e.code === 'KeyR') toggleRole();
});
addEventListener('keyup', e => { keys[e.code] = false; });

// Мышь — обзор
let dragging = false, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('mousedown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', e => {
  if (!dragging) return;
  player.yaw -= (e.clientX - lastX) * 0.005;
  player.pitch -= (e.clientY - lastY) * 0.005;
  player.pitch = Math.max(-0.6, Math.min(1.0, player.pitch));
  lastX = e.clientX; lastY = e.clientY;
});

// Свайп на телефоне (правая половина экрана)
let touchLookId = null, tLastX = 0, tLastY = 0;
renderer.domElement.addEventListener('touchstart', e => {
  for (const t of e.changedTouches) {
    if (t.clientX > innerWidth * 0.4 && touchLookId === null) {
      touchLookId = t.identifier; tLastX = t.clientX; tLastY = t.clientY;
    }
  }
}, { passive: true });
renderer.domElement.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === touchLookId) {
      player.yaw -= (t.clientX - tLastX) * 0.008;
      player.pitch -= (t.clientY - tLastY) * 0.008;
      player.pitch = Math.max(-0.6, Math.min(1.0, player.pitch));
      tLastX = t.clientX; tLastY = t.clientY;
    }
  }
}, { passive: true });
renderer.domElement.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === touchLookId) touchLookId = null;
});

// Джойстик
const joy = { x: 0, y: 0 };
const joystickEl = document.getElementById('joystick');
const stickEl = document.getElementById('stick');
let joyId = null;
joystickEl.addEventListener('touchstart', e => {
  const t = e.changedTouches[0];
  joyId = t.identifier;
  updateJoy(t);
}, { passive: true });
joystickEl.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (t.identifier === joyId) updateJoy(t);
}, { passive: true });
joystickEl.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; joy.x = joy.y = 0; stickEl.style.transform = 'translate(-50%,-50%)'; }
});
function updateJoy(t) {
  const r = joystickEl.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = t.clientX - cx, dy = t.clientY - cy;
  const max = r.width / 2 - 25;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  joy.x = dx / max; joy.y = dy / max;
  stickEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

// Кнопки
document.getElementById('btnDoor').addEventListener('click', tryOpenDoor);
document.getElementById('btnAlarm').addEventListener('click', toggleAlarm);
document.getElementById('btnRole').addEventListener('click', toggleRole);

// ---------- Логика ----------
let alarm = false;

function tryOpenDoor() {
  let best = null, bestD = 4;
  for (const d of doors) {
    const dist = player.pos.distanceTo(new THREE.Vector3(d.x, 1.5, d.z));
    if (dist < bestD) { bestD = dist; best = d; }
  }
  if (best) {
    best.open = !best.open;
    best.mesh.position.y = best.open ? 4.5 : 1.5; // поднимаем вверх
  }
}

function toggleAlarm() {
  alarm = !alarm;
  document.getElementById('alarmLabel').textContent = 'Тревога: ' + (alarm ? 'вкл' : 'выкл');
  scene.background.set(alarm ? 0x552222 : 0x87a6c4);
  scene.fog.color.set(alarm ? 0x552222 : 0x87a6c4);
}

function toggleRole() {
  player.role = player.role === 'guard' ? 'prisoner' : 'guard';
  playerMesh.material = player.role === 'guard' ? matGuard : matPrisoner;
  document.getElementById('roleLabel').textContent = 'Роль: ' + (player.role === 'guard' ? 'надзиратель' : 'заключённый');
}

// Столкновения: круг игрока против AABB
function collide(pos) {
  for (const c of colliders) {
    const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < player.radius * player.radius) {
      const d = Math.sqrt(d2) || 0.0001;
      const push = (player.radius - d);
      pos.x += (dx / d) * push;
      pos.z += (dz / d) * push;
    }
  }
}

// NPC: случайное блуждание в пределах зоны
function updateNPC(npc, dt) {
  if (npc.group.position.distanceTo(npc.target) < 0.5) {
    // новая цель
    const zoneX = npc.role === 'guard' ? 18 : 4;
    const zoneZ = npc.role === 'guard' ? 10 : 16;
    npc.target.set(
      (Math.random() - 0.5) * zoneX * 2,
      0,
      (Math.random() - 0.5) * zoneZ * 2 + (npc.role === 'guard' ? -6 : 10)
    );
  }
  const dir = new THREE.Vector3().subVectors(npc.target, npc.group.position);
  dir.y = 0;
  const dist = dir.length();
  if (dist > 0.01) {
    dir.normalize();
    npc.group.position.addScaledVector(dir, npc.speed * dt);
    npc.group.rotation.y = Math.atan2(dir.x, dir.z);
  }
}

// ---------- Цикл ----------
const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Движение игрока
  let mx = 0, mz = 0;
  if (keys['KeyW']) mz += 1;
  if (keys['KeyS']) mz -= 1;
  if (keys['KeyA']) mx -= 1;
  if (keys['KeyD']) mx += 1;
  mx += joy.x;
  mz -= joy.y;

  if (mx !== 0 || mz !== 0) {
    forward.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const move = new THREE.Vector3()
      .addScaledVector(forward, mz)
      .addScaledVector(right, mx);
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(player.speed * dt);
      player.pos.add(move);
      collide(player.pos);
    }
  }

  // Границы мира
  const limit = SIZE / 2 - 2;
  player.pos.x = Math.max(-limit, Math.min(limit, player.pos.x));
  player.pos.z = Math.max(-limit, Math.min(limit, player.pos.z));

  // Меш игрока
  playerMesh.position.set(player.pos.x, 1.1, player.pos.z);
  playerMesh.rotation.y = player.yaw;

  // Камера от третьего лица
  const camDist = 6, camHeight = 3.2;
  const camX = player.pos.x - Math.sin(player.yaw) * camDist * Math.cos(player.pitch);
  const camZ = player.pos.z - Math.cos(player.yaw) * camDist * Math.cos(player.pitch);
  const camY = player.pos.y + camHeight + Math.sin(player.pitch) * 4;
  camera.position.set(camX, camY, camZ);
  camera.lookAt(player.pos.x, player.pos.y + 1.5, player.pos.z);

  // NPC
  for (const npc of npcs) updateNPC(npc, dt);

  // Счётчик заключённых
  document.getElementById('prisonersLabel').textContent = 'Заключённых: ' + prisoners.length;

  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

animate();
