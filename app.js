// Тюрьма 3D — v0.3 (по плану 240x180, масштаб 0.5)

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87a6c4);
scene.fog = new THREE.Fog(0x87a6c4, 80, 180);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 600);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// ---------- Свет ----------
scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 0.95));
const sun = new THREE.DirectionalLight(0xffffff, 1.1);
sun.position.set(50, 80, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;
scene.add(sun);

// ---------- Материалы ----------
const matGround = new THREE.MeshLambertMaterial({ color: 0x5a6b52 });
const matWall = new THREE.MeshLambertMaterial({ color: 0x9a9a9a });
const matWallIn = new THREE.MeshLambertMaterial({ color: 0xbfbfbf });
const matCell = new THREE.MeshLambertMaterial({ color: 0xd9c97a }); // жилые блоки (жёлтый)
const matCorridor = new THREE.MeshLambertMaterial({ color: 0xc9c9c9 }); // коридоры (серый)
const matService = new THREE.MeshLambertMaterial({ color: 0x9ed49e }); // служебные (зелёный)
const matYard = new THREE.MeshLambertMaterial({ color: 0xd6b8e8 }); // прогулочный двор (сиреневый)
const matEntry = new THREE.MeshLambertMaterial({ color: 0xa8d0ee }); // входной блок (голубой)
const matGuardRoom= new THREE.MeshLambertMaterial({ color: 0xf2c4c4 }); // охрана (розовый)
const matDoor = new THREE.MeshLambertMaterial({ color: 0x3f6fb5 });
const matBars = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });
const matGuard = new THREE.MeshLambertMaterial({ color: 0x1f4fa0 });
const matPrisoner = new THREE.MeshLambertMaterial({ color: 0xd06a1f });
const matPlayer = new THREE.MeshLambertMaterial({ color: 0x2fa04a });

// ---------- Земля ----------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), matGround);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---------- Коллайдеры ----------
const colliders = [];
function addBox(w, h, d, x, y, z, mat, solid = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (solid) colliders.push({
    minX: x - w/2, maxX: x + w/2,
    minZ: z - d/2, maxZ: z + d/2, mesh
  });
  return mesh;
}

// Пол комнаты (цветной)
function addFloor(w, d, x, z, mat) {
  addBox(w, 0.08, d, x, 0.04, z, mat, false);
}

// Стена с проёмом по центру (ось вдоль X или Z)
// axis='x' — стена тянется вдоль X, проём в середине по X
// axis='z' — стена тянется вдоль Z, проём в середине по Z
const WALL_H = 4;
const T = 0.3;
function addWallGap(len, x, z, axis, gap = 2.4, mat = matWallIn) {
  const side = (len - gap) / 2;
  if (side <= 0) return;
  if (axis === 'x') {
    addBox(side, WALL_H, T, x - (gap/2 + side/2), WALL_H/2, z, mat);
    addBox(side, WALL_H, T, x + (gap/2 + side/2), WALL_H/2, z, mat);
    addBox(gap, WALL_H - 3, T, x, 3 + (WALL_H-3)/2, z, mat);
  } else {
    addBox(T, WALL_H, side, x, WALL_H/2, z - (gap/2 + side/2), mat);
    addBox(T, WALL_H, side, x, WALL_H/2, z + (gap/2 + side/2), mat);
    addBox(T, WALL_H - 3, gap, x, 3 + (WALL_H-3)/2, z, mat);
  }
}

// ---------- Внешний контур (примерно 120x90) ----------
// Строим по плану: центральная ось X=0, вход снизу (-Z), двор сверху (+Z)
const HALF_X = 60, HALF_Z = 45;
addBox(HALF_X*2, WALL_H, T, 0, WALL_H/2, -HALF_Z, matWall);
addBox(HALF_X*2, WALL_H, T, 0, WALL_H/2, HALF_Z, matWall);
addBox(T, WALL_H, HALF_Z*2, -HALF_X, WALL_H/2, 0, matWall);
addBox(T, WALL_H, HALF_Z*2, HALF_X, WALL_H/2, 0, matWall);

// ---------- Центральная ось / главный коридор ----------
addFloor(8, 60, 0, 5, matCorridor); // главный коридор по X=0

// ---------- Входной блок (снизу, Z от -45 до -30) ----------
addFloor(24, 12, 0, -36, matEntry);
addWallGap(24, 0, -30, 'x', 3, matWallIn); // стена между входом и главным коридором (проход)
// Внутренние перегородки входного блока
addWallGap(12, -6, -36, 'z', 2, matWallIn);
addWallGap(12, 6, -36, 'z', 2, matWallIn);

// ---------- Жилой блок A (слева сверху: X<0, Z>0) ----------
const cellBlockW = 34, cellBlockD = 14;
function makeCellBlock(cx, cz, labelColor = matCell) {
  addFloor(cellBlockW, cellBlockD, cx, cz, labelColor);
  // внешние стены блока
  addBox(cellBlockW, WALL_H, T, cx, WALL_H/2, cz - cellBlockD/2, matWallIn);
  addBox(cellBlockW, WALL_H, T, cx, WALL_H/2, cz + cellBlockD/2, matWallIn);
  addBox(T, WALL_H, cellBlockD, cx - cellBlockW/2, WALL_H/2, cz, matWallIn);
  addBox(T, WALL_H, cellBlockD, cx + cellBlockW/2, WALL_H/2, cz, matWallIn);

  // центральный жилой коридор внутри блока
  addFloor(cellBlockW - 2, 3, cx, cz, matCorridor);

  // камеры: 2 ряда по 5
  const n = 5;
  const cw = (cellBlockW - 2) / n;
  for (let i = 0; i < n; i++) {
    const x = cx - cellBlockW/2 + 1 + cw * (i + 0.5);
    // верхний ряд
    addBox(T, WALL_H, cellBlockD/2 - 1.5, x - cw/2, WALL_H/2, cz + cellBlockD/4, matWallIn);
    addWallGap(cw, x, cz + 1.5, 'x', 1.4, matWallIn); // стена с дверью в коридор
    // нижний ряд
    addBox(T, WALL_H, cellBlockD/2 - 1.5, x - cw/2, WALL_H/2, cz - cellBlockD/4, matWallIn);
    addWallGap(cw, x, cz - 1.5, 'x', 1.4, matWallIn);
  }
}

// Блок A (слева сверху)
makeCellBlock(-24, 20);
// Блок B (слева снизу)
makeCellBlock(-24, 2);
// Блок C (справа снизу)
makeCellBlock( 24, 2);

// ---------- Комната охраны (справа сверху) ----------
addFloor(22, 14, 24, 20, matGuardRoom);
addBox(22, WALL_H, T, 24, WALL_H/2, 27, matWallIn);
addBox(T, WALL_H, 14, 13, WALL_H/2, 20, matWallIn);
addBox(T, WALL_H, 14, 35, WALL_H/2, 20, matWallIn);
addWallGap(22, 24, 13, 'x', 2.5, matWallIn);

// ---------- Служебный блок (сверху слева и справа от двора) ----------
// Слева от двора: склад/мастерская/медпункт/душевые
addFloor(18, 12, -32, 36, matService);
// Справа: столовая/кухня/персонал
addFloor(18, 12, 32, 36, matService);
// Стены служебных блоков (упрощённо)
addBox(18, WALL_H, T, -32, WALL_H/2, 42, matWallIn);
addBox(18, WALL_H, T, 32, WALL_H/2, 42, matWallIn);
addWallGap(18, -32, 30, 'x', 2.5, matWallIn);
addWallGap(18, 32, 30, 'x', 2.5, matWallIn);

// ---------- Прогулочный двор (сверху по центру) ----------
addFloor(26, 16, 0, 34, matYard);
addBox(26, WALL_H, T, 0, WALL_H/2, 42, matWall);
addWallGap(26, 0, 26, 'x', 4, matWall); // вход во двор из главного коридора

// ---------- Двери (интерактивные) ----------
const doors = [];
function addDoor(x, z, axis = 'x') {
  const w = axis === 'x' ? 2.4 : 0.25;
  const d = axis === 'x' ? 0.25 : 2.4;
  const mesh = addBox(w, 3, d, x, 1.5, z, matDoor);
  doors.push({ mesh, open: false, x, z });
  return mesh;
}
// Несколько дверей на ключевых проходах
addDoor(0, -30, 'x'); // вход в главный коридор
addDoor(0, 26, 'x'); // вход во двор
addDoor(-12, 2, 'z'); // в блок B
addDoor(12, 2, 'z'); // в блок C
addDoor(-12, 20, 'z');// в блок A

// ---------- NPC ----------
const npcs = [];
function makeNPC(mat, x, z, role) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.1, 4, 8), mat);
  body.position.y = 1.0;
  body.castShadow = true;
  g.add(body);
  g.position.set(x, 0, z);
  scene.add(g);
  const npc = { group: g, role, target: new THREE.Vector3(x, 0, z), speed: role === 'guard' ? 2.5 : 1.4 };
  npcs.push(npc);
  return npc;
}

const prisoners = [];
for (let i = 0; i < 18; i++) {
  const x = -28 + (i % 6) * 10;
  const z = -4 + Math.floor(i / 6) * 8;
  prisoners.push(makeNPC(matPrisoner, x, z, 'prisoner'));
}
const guards = [];
for (let i = 0; i < 6; i++) {
  guards.push(makeNPC(matGuard, 18 + i * 3, 18, 'guard'));
}

// ---------- Игрок ----------
const player = {
  pos: new THREE.Vector3(0, 0, -38),
  yaw: 0,
  pitch: 0.2,
  speed: 6,
  radius: 0.5,
  role: 'guard'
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

const joy = { x: 0, y: 0 };
const joystickEl = document.getElementById('joystick');
const stickEl = document.getElementById('stick');
let joyId = null;
joystickEl.addEventListener('touchstart', e => {
  const t = e.changedTouches[0]; joyId = t.identifier; updateJoy(t);
}, { passive: true });
joystickEl.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (t.identifier === joyId) updateJoy(t);
}, { passive: true });
joystickEl.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; joy.x = joy.y = 0; stickEl.style.transform = 'translate(-50%,-50%)'; }
});
function updateJoy(t) {
  const r = joystickEl.getBoundingClientRect();
  const cx = r.left + r.width/2, cy = r.top + r.height/2;
  let dx = t.clientX - cx, dy = t.clientY - cy;
  const max = r.width/2 - 25;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = dx/len*max; dy = dy/len*max; }
  joy.x = dx/max; joy.y = dy/max;
  stickEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

document.getElementById('btnDoor').addEventListener('click', tryOpenDoor);
document.getElementById('btnAlarm').addEventListener('click', toggleAlarm);
document.getElementById('btnRole').addEventListener('click', toggleRole);

// ---------- Логика ----------
let alarm = false;

function tryOpenDoor() {
  let best = null, bestD = 6;
  for (const d of doors) {
    const dist = player.pos.distanceTo(new THREE.Vector3(d.x, 1.5, d.z));
    if (dist < bestD) { bestD = dist; best = d; }
  }
  if (best) {
    best.open = !best.open;
    best.mesh.position.y = best.open ? 4.5 : 1.5;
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

function collide(pos) {
  for (const c of colliders) {
    const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx*dx + dz*dz;
    if (d2 < player.radius * player.radius) {
      const d = Math.sqrt(d2) || 0.0001;
      const push = player.radius - d;
      pos.x += (dx/d) * push;
      pos.z += (dz/d) * push;
    }
  }
}

function updateNPC(npc, dt) {
  if (npc.group.position.distanceTo(npc.target) < 0.6) {
    const zone = npc.role === 'guard' ? 26 : 30;
    npc.target.set(
      (Math.random() - 0.5) * zone * 2,
      0,
      (Math.random() - 0.5) * zone * 2 + 4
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
    const move = new THREE.Vector3().addScaledVector(forward, mz).addScaledVector(right, mx);
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(player.speed * dt);
      player.pos.add(move);
      collide(player.pos);
    }
  }

  const limitX = HALF_X - 2, limitZ = HALF_Z - 2;
  player.pos.x = Math.max(-limitX, Math.min(limitX, player.pos.x));
  player.pos.z = Math.max(-limitZ, Math.min(limitZ, player.pos.z));

  playerMesh.position.set(player.pos.x, 1.1, player.pos.z);
  playerMesh.rotation.y = player.yaw;

  // Камера от третьего лица
  const camDist = 8, camHeight = 4.5;
  const camX = player.pos.x - Math.sin(player.yaw) * camDist * Math.cos(player.pitch);
  const camZ = player.pos.z - Math.cos(player.yaw) * camDist * Math.cos(player.pitch);
  const camY = player.pos.y + camHeight + Math.sin(player.pitch) * 4;
  camera.position.set(camX, camY, camZ);
  camera.lookAt(player.pos.x, player.pos.y + 1.5, player.pos.z);

  for (const npc of npcs) updateNPC(npc, dt);

  document.getElementById('prisonersLabel').textContent = 'Заключённых: ' + prisoners.length;
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

animate();
