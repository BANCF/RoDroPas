/**
 * Cảnh 3D Phòng bay — sân cỏ, lưới 1 m, ô vuông 3×3 m, 4 cọc góc, cây bên rìa,
 * vệt đường bay mờ dần, 2 góc camera (theo sau drone / người lái đứng xem).
 * Hỗ trợ chế độ "Đồ họa nhẹ" để chạy >= 30 FPS trên laptop chip đồ họa tích hợp.
 */
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createDroneModel } from './droneModel.js';

const MAX_TRAIL_POINTS = 180;

export function createFlightScene(container, { lowGraphics = false } = {}) {
  let isLow = Boolean(lowGraphics);

  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      antialias: !isLow,
      powerPreference: isLow ? 'low-power' : 'default',
      failIfMajorPerformanceCaveat: false,
    });
  } catch {
    renderer = new T.WebGLRenderer({
      antialias: false,
      stencil: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    });
  }
  renderer.setPixelRatio(isLow ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = !isLow;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new T.Scene();
  scene.background = new T.Color('#cfe4f2');
  scene.fog = new T.Fog('#cfe4f2', 11, 28);

  if (!isLow) {
    try {
      const pmrem = new T.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.55;
      pmrem.dispose();
    } catch {
      // Bỏ qua nếu thiết bị yếu không hỗ trợ PMREM
    }
  }

  const camera = new T.PerspectiveCamera(
    48,
    (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    0.05,
    60
  );

  // Ánh sáng tự nhiên khớp ảnh mẫu 3d_bay.png
  const hemi = new T.HemisphereLight('#eef7ff', '#7ea856', 1.2);
  scene.add(hemi);

  const sun = new T.DirectionalLight('#fff6e5', 1.85);
  sun.position.set(-4, 9, 5);
  sun.castShadow = !isLow;
  sun.shadow.mapSize.set(isLow ? 512 : 2048, isLow ? 512 : 2048);
  Object.assign(sun.shadow.camera, {
    left: -6,
    right: 6,
    top: 6,
    bottom: -6,
    near: 1,
    far: 24,
  });
  sun.shadow.radius = 3;
  scene.add(sun);

  // Sân cỏ và lưới 1 m
  const ground = new T.Mesh(
    new T.PlaneGeometry(44, 44),
    new T.MeshStandardMaterial({ color: '#9ec870', roughness: 0.95, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new T.GridHelper(16, 16, '#ffffff', '#ffffff');
  grid.material.transparent = true;
  grid.material.opacity = 0.22;
  grid.position.y = 0.004;
  scene.add(grid);

  // Ô vuông trắng 3 × 3 m
  const halfSq = 1.5;
  const lineW = 0.06;
  const lineMat = new T.MeshStandardMaterial({ color: '#f6f6f2', roughness: 0.9 });
  for (const [x, z, w, d] of [
    [0, -halfSq, 2 * halfSq + lineW, lineW],
    [0, halfSq, 2 * halfSq + lineW, lineW],
    [-halfSq, 0, lineW, 2 * halfSq],
    [halfSq, 0, lineW, 2 * halfSq],
  ]) {
    const strip = new T.Mesh(new T.PlaneGeometry(w, d), lineMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.008, z);
    strip.receiveShadow = true;
    scene.add(strip);
  }

  // Điểm xuất phát hình tròn tâm (0, 0)
  const homeRing = new T.Mesh(
    new T.RingGeometry(0.18, 0.24, 32),
    new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide, transparent: true, opacity: 0.75 })
  );
  homeRing.rotation.x = -Math.PI / 2;
  homeRing.position.y = 0.01;
  scene.add(homeRing);

  // Vật thể hỗ trợ trực quan cho Bài 1: vòng mục tiêu độ cao 0,5 m
  const b1RingMat = new T.MeshBasicMaterial({
    color: '#ee6a24',
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.7,
  });
  const b1Ring = new T.Mesh(new T.TorusGeometry(0.45, 0.02, 10, 36), b1RingMat);
  b1Ring.rotation.x = Math.PI / 2;
  b1Ring.position.set(0, 0.5, 0);
  b1Ring.visible = false;
  scene.add(b1Ring);

  // Vật thể hỗ trợ trực quan cho Bài 2: vùng trụ mờ đường kính 1 m, cao 0,5–1,5 m
  const b2ZoneMat = new T.MeshBasicMaterial({
    color: '#ee6a24',
    transparent: true,
    opacity: 0.16,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const b2Zone = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 1.0, 28, 1, true), b2ZoneMat);
  b2Zone.position.set(0, 1.0, 0);
  b2Zone.visible = false;
  scene.add(b2Zone);

  const b2FloorMat = new T.MeshBasicMaterial({
    color: '#ee6a24',
    transparent: true,
    opacity: 0.65,
    side: T.DoubleSide,
  });
  const b2FloorRing = new T.Mesh(new T.RingGeometry(0.47, 0.53, 36), b2FloorMat);
  b2FloorRing.rotation.x = -Math.PI / 2;
  b2FloorRing.position.y = 0.014;
  b2FloorRing.visible = false;
  scene.add(b2FloorRing);

  // 4 cọc góc ô 3 × 3 m
  const cornerCoords = [
    [-halfSq, halfSq],
    [-halfSq, -halfSq],
    [halfSq, -halfSq],
    [halfSq, halfSq],
  ];
  const cones = cornerCoords.map(([x, z]) => {
    const group = new T.Group();
    const mat = new T.MeshStandardMaterial({ color: '#f07a20', roughness: 0.55 });
    const cone = new T.Mesh(new T.ConeGeometry(0.11, 0.3, 18), mat);
    cone.position.y = 0.15;
    cone.castShadow = !isLow;
    const base = new T.Mesh(new T.BoxGeometry(0.26, 0.025, 0.26), mat);
    base.position.y = 0.0125;
    const halo = new T.Mesh(
      new T.RingGeometry(0.35, 0.45, 28),
      new T.MeshBasicMaterial({ color: '#ee6a24', side: T.DoubleSide, transparent: true, opacity: 0 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.015;
    group.add(cone, base, halo);
    group.position.set(x, 0, z);
    scene.add(group);
    return { group, mat, haloMat: halo.material };
  });

  // Hàng cây đơn giản quanh rìa
  const treesGroup = new T.Group();
  const treePositions = [
    [-6.2, -8.5, 2.6],
    [-3.6, -9.6, 3.2],
    [-0.8, -9.2, 2.8],
    [2.6, -9.8, 3.3],
    [5.4, -8.6, 2.7],
    [-9.4, -5.0, 3.0],
    [8.0, -6.5, 2.9],
    [-10.2, -1.5, 2.6],
    [9.6, -2.2, 3.1],
    [-1.9, -10.4, 2.4],
  ];
  const trunkMat = new T.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.9 });
  const leafMat1 = new T.MeshStandardMaterial({ color: '#3f7d3a', roughness: 0.9 });
  const leafMat2 = new T.MeshStandardMaterial({ color: '#4a8c42', roughness: 0.9 });

  treePositions.forEach(([x, z, h], idx) => {
    const t = new T.Group();
    const trunk = new T.Mesh(new T.CylinderGeometry(0.09, 0.12, h * 0.35, 8), trunkMat);
    trunk.position.y = h * 0.175;
    const c1 = new T.Mesh(new T.ConeGeometry(h * 0.32, h * 0.72, 10), leafMat1);
    c1.position.y = h * 0.62;
    const c2 = new T.Mesh(new T.ConeGeometry(h * 0.24, h * 0.54, 10), leafMat2);
    c2.position.y = h * 0.88;
    t.add(trunk, c1, c2);
    t.position.set(x, 0, z);
    t.userData.isExtra = idx >= 5;
    treesGroup.add(t);
  });
  scene.add(treesGroup);

  function applyTreeVisibility() {
    treesGroup.children.forEach((child) => {
      child.visible = !isLow || !child.userData.isExtra;
    });
  }
  applyTreeVisibility();

  // Nhóm drone (scale lớn hơn thật ~3x nhẹ? Giữ 2.5x? Theo 02-so-lieu-drone.md khoảng cách motor 110mm => scale 0.0022 để học sinh dễ nhìn rõ vòng cam/cánh xanh trên màn hình)
  const DRONE_VISUAL_SCALE = 0.0028;
  const droneRoot = new T.Group();
  droneRoot.rotation.order = 'YXZ';
  let droneModel = createDroneModel({ lowGraphics: isLow });
  droneModel.group.scale.setScalar(DRONE_VISUAL_SCALE);
  // Nâng nhẹ gốc mô hình để đáy pin chạm mặt đất ở y = 0
  droneModel.group.position.y = 0.025;
  droneRoot.add(droneModel.group);
  scene.add(droneRoot);

  // Bóng tròn mềm dưới mặt đất giúp căn độ cao dễ dàng (hữu ích cả khi bật Đồ họa nhẹ)
  const shadowBlobMat = new T.MeshBasicMaterial({
    color: '#1b2e18',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadowBlob = new T.Mesh(new T.CircleGeometry(0.24, 24), shadowBlobMat);
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.011;
  scene.add(shadowBlob);

  // Vệt đường bay dạng dải băng 3D màu xanh #2ea5eb giống 3d_bay.png
  const maxRibbonVerts = (MAX_TRAIL_POINTS - 1) * 6;
  const trailPositions = new Float32Array(maxRibbonVerts * 3);
  const trailGeo = new T.BufferGeometry();
  trailGeo.setAttribute('position', new T.BufferAttribute(trailPositions, 3));
  trailGeo.setDrawRange(0, 0);
  const trailMesh = new T.Mesh(
    trailGeo,
    new T.MeshBasicMaterial({
      color: '#2ea5eb',
      transparent: true,
      opacity: 0.62,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );
  scene.add(trailMesh);

  const trailRing = [];
  let trailTimer = 0;

  function clearTrail() {
    trailRing.length = 0;
    trailGeo.setDrawRange(0, 0);
  }

  function pushTrailPoint(x, y, z) {
    trailRing.push([x, Math.max(0.03, y + 0.025), z]);
    if (trailRing.length > MAX_TRAIL_POINTS) trailRing.shift();

    const segs = trailRing.length - 1;
    if (segs <= 0) {
      trailGeo.setDrawRange(0, 0);
      return;
    }
    const hw = 0.03;
    let ptr = 0;
    for (let i = 0; i < segs; i += 1) {
      const a = trailRing[i];
      const b = trailRing[i + 1];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * hw;
      const nz = (dx / len) * hw;
      const ax0 = a[0] - nx; const az0 = a[2] - nz;
      const ax1 = a[0] + nx; const az1 = a[2] + nz;
      const bx0 = b[0] - nx; const bz0 = b[2] - nz;
      const bx1 = b[0] + nx; const bz1 = b[2] + nz;

      trailPositions[ptr++] = ax0; trailPositions[ptr++] = a[1]; trailPositions[ptr++] = az0;
      trailPositions[ptr++] = ax1; trailPositions[ptr++] = a[1]; trailPositions[ptr++] = az1;
      trailPositions[ptr++] = bx1; trailPositions[ptr++] = b[1]; trailPositions[ptr++] = bz1;

      trailPositions[ptr++] = ax0; trailPositions[ptr++] = a[1]; trailPositions[ptr++] = az0;
      trailPositions[ptr++] = bx1; trailPositions[ptr++] = b[1]; trailPositions[ptr++] = bz1;
      trailPositions[ptr++] = bx0; trailPositions[ptr++] = b[1]; trailPositions[ptr++] = bz0;
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.setDrawRange(0, segs * 6);
  }

  // Camera modes: 0 = Theo sau drone, 1 = Người lái đứng xem
  let cameraMode = 0;
  const camPosCurrent = new T.Vector3(0, 1.35, 2.35);
  const camLookCurrent = new T.Vector3(0, 0.25, 0);
  const tmpTargetPos = new T.Vector3();
  const tmpLookAt = new T.Vector3();

  function setCameraMode(mode) {
    cameraMode = mode % 2;
    return cameraMode;
  }

  function toggleCameraMode() {
    cameraMode = (cameraMode + 1) % 2;
    return cameraMode;
  }

  function getCameraModeLabel() {
    return cameraMode === 0 ? 'Theo sau drone' : 'Người lái đứng xem';
  }

  function setLowGraphicsMode(enabled) {
    const next = Boolean(enabled);
    if (next === isLow) return;
    isLow = next;
    renderer.setPixelRatio(isLow ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isLow;
    sun.castShadow = !isLow;
    applyTreeVisibility();

    // Tái tạo mô hình drone theo mức đồ họa
    droneRoot.remove(droneModel.group);
    droneModel = createDroneModel({ lowGraphics: isLow });
    droneModel.group.scale.setScalar(DRONE_VISUAL_SCALE);
    droneModel.group.position.y = 0.022;
    droneRoot.add(droneModel.group);
  }

  function updateMissionVisuals(missionState, timeSec) {
    if (!missionState) return;

    // Bài 1: vòng độ cao 0,5 m
    const isB1 = missionState.id === 'bai-1';
    b1Ring.visible = isB1;
    if (isB1) {
      b1RingMat.color.set(missionState.b1ReachedAlt ? '#1f9d55' : '#ee6a24');
    }

    // Bài 2: vùng trụ đứng yên 1 m
    const isB2 = missionState.id === 'bai-2';
    b2Zone.visible = isB2;
    b2FloorRing.visible = isB2;
    if (isB2) {
      const col = missionState.b2InsideZone ? '#1f9d55' : '#ee6a24';
      b2ZoneMat.color.set(col);
      b2FloorMat.color.set(col);
      b2ZoneMat.opacity = missionState.b2InsideZone ? 0.24 : 0.14;
    }

    // Bài 3: đổi màu 4 cọc góc
    const isB3 = missionState.id === 'bai-3';
    cones.forEach((c, idx) => {
      const num = idx + 1;
      if (!isB3) {
        c.mat.color.set('#f07a20');
        c.haloMat.opacity = 0;
        return;
      }
      if (num < missionState.b3NextCorner) {
        c.mat.color.set('#1f9d55');
        c.haloMat.color.set('#1f9d55');
        c.haloMat.opacity = 0.4;
      } else if (num === missionState.b3NextCorner) {
        c.mat.color.set('#ee6a24');
        c.haloMat.color.set('#ee6a24');
        c.haloMat.opacity = 0.4 + 0.45 * Math.abs(Math.sin(timeSec * 4));
      } else {
        c.mat.color.set('#e5a570');
        c.haloMat.opacity = 0;
      }
    });
  }

  function render(physicsState, dt) {
    droneRoot.position.set(physicsState.x, physicsState.y, physicsState.z);
    droneRoot.rotation.set(physicsState.pitch, physicsState.yaw, physicsState.roll);
    droneModel.updateProps(physicsState.motors, dt);

    shadowBlob.position.set(physicsState.x, 0.011, physicsState.z);
    const shScale = Math.max(0.55, 1 - physicsState.y * 0.16);
    shadowBlob.scale.setScalar(shScale);
    shadowBlobMat.opacity = Math.max(0.08, 0.28 - physicsState.y * 0.08);

    if (physicsState.isAirborne) {
      trailTimer += dt;
      if (trailTimer >= 0.06) {
        trailTimer = 0;
        pushTrailPoint(physicsState.x, physicsState.y, physicsState.z);
      }
    }

    if (cameraMode === 0) {
      // Theo sau drone theo hướng yaw (gần và rõ giống 3d_bay.png)
      const dist = 1.65;
      const height = 0.72;
      const behindX = physicsState.x + Math.sin(physicsState.yaw) * dist;
      const behindZ = physicsState.z + Math.cos(physicsState.yaw) * dist;
      tmpTargetPos.set(behindX, Math.max(0.42, physicsState.y + height), behindZ);
      tmpLookAt.set(
        physicsState.x - Math.sin(physicsState.yaw) * 0.45,
        physicsState.y + 0.1,
        physicsState.z - Math.cos(physicsState.yaw) * 0.45
      );
      camPosCurrent.lerp(tmpTargetPos, Math.min(1, dt * 6.5));
      camLookCurrent.lerp(tmpLookAt, Math.min(1, dt * 9));
    } else {
      // Người lái đứng cố định bên ngoài ô 3 × 3 m
      tmpTargetPos.set(0, 1.55, 4.2);
      tmpLookAt.set(physicsState.x * 0.65, Math.max(0.18, physicsState.y * 0.8), physicsState.z * 0.65);
      camPosCurrent.lerp(tmpTargetPos, Math.min(1, dt * 5));
      camLookCurrent.lerp(tmpLookAt, Math.min(1, dt * 8));
    }

    camera.position.copy(camPosCurrent);
    camera.lookAt(camLookCurrent);
    renderer.render(scene, camera);
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener('resize', resize);

  function dispose() {
    window.removeEventListener('resize', resize);
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    scene,
    cones,
    clearTrail,
    setCameraMode,
    toggleCameraMode,
    getCameraModeLabel,
    setLowGraphicsMode,
    updateMissionVisuals,
    render,
    resize,
    dispose,
    isFallback: false,
  };
}
