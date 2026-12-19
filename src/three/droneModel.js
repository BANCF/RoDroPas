/**
 * Mô hình 3D mini drone chuyển thể từ tai-nguyen/mo-hinh-3d/scene.js (Three.js r170).
 * Đơn vị bên trong group là mm, đầu drone hướng về phía -z.
 * Khi đặt trong cảnh bay (đơn vị mét), scale group bằng 0.001 (hoặc lớn hơn nhẹ nếu muốn dễ nhìn).
 */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ARM_HALF_MM } from '../config/drone.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const std = (color, roughness = 0.6, metalness = 0, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function createMaterials(lowGraphics) {
  const propA = lowGraphics
    ? new T.MeshStandardMaterial({ color: '#1f6fe0', roughness: 0.35, transparent: true, opacity: 0.85, side: T.DoubleSide })
    : new T.MeshPhysicalMaterial({ color: '#1f6fe0', roughness: 0.25, transmission: 0.25, thickness: 1, side: T.DoubleSide });

  const propB = lowGraphics
    ? new T.MeshStandardMaterial({ color: '#ff7a1f', roughness: 0.35, transparent: true, opacity: 0.85, side: T.DoubleSide })
    : new T.MeshPhysicalMaterial({ color: '#ff7a1f', roughness: 0.25, transmission: 0.25, thickness: 1, side: T.DoubleSide });

  return {
    pla: std('#f1f1ee', 0.62),
    dark: std('#23262b', 0.5),
    pcb: std('#15181c', 0.45),
    blue: std('#1c5fb0', 0.45),
    green: std('#1d6b45', 0.5),
    metal: std('#c9ccd0', 0.28, 0.9),
    gold: std('#d9b45a', 0.35, 0.85),
    orange: std('#ee6a24', 0.5),
    pA: propA,
    pB: propB,
    red: std('#d1262b', 0.5),
    black: std('#121212', 0.5),
    white: std('#f4f4f4', 0.5),
    wblue: std('#2457c9', 0.5),
    bat: std('#c9cfd8', 0.32, 0.35),
    yellow: std('#f0c419', 0.6),
    ledRed: std('#ff3b30', 0.4, 0, { emissive: '#ff2010', emissiveIntensity: 2.0 }),
  };
}

export function createDroneModel({ lowGraphics = false } = {}) {
  const M = createMaterials(lowGraphics);
  const segScale = lowGraphics ? 0.5 : 1;
  const g = new T.Group();
  const castShadow = !lowGraphics;

  const add = (parent, geo, mat, x = 0, y = 0, z = 0, tag = '') => {
    const m = new T.Mesh(geo, mat);
    m.userData.tag = tag;
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = !lowGraphics;
    parent.add(m);
    return m;
  };

  const box = (parent, w, h, d, mat, x, y, z, r = 0, tag = '') =>
    add(
      parent,
      r && !lowGraphics ? new RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d),
      mat,
      x,
      y,
      z,
      tag
    );

  const cyl = (parent, r, h, mat, x, y, z, r2 = r, tag = '') =>
    add(parent, new T.CylinderGeometry(r2, r, h, Math.max(12, Math.round(32 * segScale))), mat, x, y, z, tag);

  const wire = (parent, pts, mat, r = 0.55, tag = '') =>
    add(
      parent,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p))), lowGraphics ? 14 : 28, r, lowGraphics ? 5 : 7),
      mat,
      0,
      0,
      0,
      tag
    );

  function buildProp(isCW) {
    const pg = new T.Group();
    const mat = isCW ? M.pA : M.pB;
    const s = isCW ? 1 : -1;
    const n = lowGraphics ? 14 : 24;
    const m = lowGraphics ? 4 : 6;
    for (const k of [0, 1]) {
      const p = [];
      const ix = [];
      for (let i = 0; i <= n; i += 1) {
        const u = i / n;
        const r = 2 + u * 30.5;
        const ch =
          (2.2 + 6.2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.8)), 0.9)) *
          (u > 0.93 ? Math.sqrt(Math.max(0.02, 1 - ((u - 0.93) / 0.07) ** 2)) : 1);
        const a = ((34 - 24 * u) * Math.PI) / 180;
        for (let j = 0; j <= m; j += 1) {
          const c = (j / m - 0.5) * ch;
          p.push(r, s * c * Math.sin(a) + 0.5 * (1 - (2 * j / m - 1) ** 2), c * Math.cos(a));
        }
      }
      for (let i = 0; i < n; i += 1) {
        for (let j = 0; j < m; j += 1) {
          const a = i * (m + 1) + j;
          const b = a + m + 1;
          ix.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
      const q = new T.BufferGeometry();
      q.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      q.setIndex(ix);
      q.computeVertexNormals();
      const b = add(pg, q, mat, 0, 0, 0, 'canh');
      b.rotation.y = k * Math.PI;
    }
    cyl(pg, 2.6, 3.6, mat, 0, 0, 0, 2.6, 'canh');
    return pg;
  }

  function buildEsp(parent) {
    box(parent, 28, 1.6, 52, M.pcb, 0, 0, 0, 0.6, 'esp32');
    box(parent, 18, 0.9, 25.5, M.dark, 0, 1.2, -13.5, 0, 'esp32');
    box(parent, 15.6, 2.4, 17.5, M.metal, 0, 2.6, -11, 0, 'esp32');
    box(parent, 8, 2.8, 6, M.metal, 0, 2.1, 24.5, 0.5, 'esp32');
    box(parent, 5, 1.4, 5, M.dark, 5, 1.5, 10, 0, 'esp32');
    box(parent, 4, 1.6, 6, M.dark, -5, 1.5, 9, 0, 'esp32');
    if (!lowGraphics) {
      for (const x of [-12.7, 12.7]) {
        box(parent, 2.4, 2.4, 38, M.dark, x, -2, 0, 0, 'esp32');
      }
    }
    box(parent, 1.4, 0.8, 0.9, M.ledRed, -9.5, 1.3, 3, 0, 'esp32');
  }

  const a = ARM_HALF_MM;
  // [id, x, z, isCW]
  const mo = [
    ['m4', -a, -a, 1],
    ['m2', a, -a, 0],
    ['m3', -a, a, 0],
    ['m1', a, a, 1],
  ];

  // Thân khung giữa
  box(g, 38, 3, 58, M.pla, 0, 1.5, 0, 1.4, 'khung');

  const propGroups = {};
  const spinDiscs = {};
  const motorDirs = { m1: 1, m2: -1, m3: -1, m4: 1 };

  for (const [id, x, z, cw] of mo) {
    const arm = box(g, 9, 4, 50, M.pla, x / 2, 2, z / 2, 1.4, 'khung');
    arm.rotation.y = Math.atan2(x, z);

    add(
      g,
      new T.LatheGeometry(
        [
          [4.35, -2],
          [6, -2],
          [6, 6],
          [4.35, 6],
          [4.35, -2],
        ].map((p) => new T.Vector2(...p)),
        lowGraphics ? 16 : 36
      ),
      M.pla,
      x,
      0,
      z,
      'khung'
    );

    cyl(g, 4.25, 20, M.metal, x, 4.5, z, 4.25, 'dong-co');
    const q = V(x, 0, z).normalize();
    cyl(g, 1.7, 11, M.pla, x + q.x * 6.4, -6.5, z + q.z * 6.4, 1.3, 'dong-co');
    cyl(g, 1.6, 1, M.gold, x, 14.8, z, 1.6, 'dong-co');
    cyl(g, 0.5, 6, M.metal, x, 16.5, z, 0.5, 'dong-co');

    const pGroup = buildProp(cw);
    pGroup.position.set(x, 18, z);
    pGroup.rotation.y = { m4: 0.5, m2: -0.35, m3: 0.95, m1: -0.9 }[id];
    g.add(pGroup);
    propGroups[id] = pGroup;

    // Đĩa mờ khi cánh quay nhanh
    const discMat = new T.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const disc = new T.Mesh(new T.CircleGeometry(32.5, lowGraphics ? 20 : 36), discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 18.4, z);
    g.add(disc);

    const ringMat = new T.MeshBasicMaterial({
      color: cw ? '#1f6fe0' : '#ff7a1f',
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const ring = new T.Mesh(new T.RingGeometry(29.5, 32.5, lowGraphics ? 20 : 36), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 18.5, z);
    g.add(ring);

    spinDiscs[id] = { discMat, ringMat };

    // Vòng bảo vệ cánh (2 vòng trước z < 0 màu cam)
    const isFront = z < 0;
    add(
      g,
      new T.LatheGeometry(
        [
          [35, 13.5],
          [36.5, 13.5],
          [36.5, 22],
          [35, 22],
          [35, 13.5],
        ].map((p) => new T.Vector2(...p)),
        lowGraphics ? 24 : 64
      ),
      isFront ? M.orange : M.pla,
      x,
      0,
      z,
      'vong'
    );
    for (let i = 0; i < 3; i += 1) {
      const t = Math.atan2(x, z) + Math.PI / 3 + (i * 2 * Math.PI) / 3;
      wire(
        g,
        [
          [x + Math.sin(t) * 5.4, 4, z + Math.cos(t) * 5.4],
          [x + Math.sin(t) * 20, 8.5, z + Math.cos(t) * 20],
          [x + Math.sin(t) * 35.6, 14.4, z + Math.cos(t) * 35.6],
        ],
        isFront ? M.orange : M.pla,
        1.15,
        'vong'
      );
    }

    // Mạch MOSFET trên tay đòn
    const b = new T.Group();
    box(b, 8, 1.2, 11, M.green, 0, 0, 0, 0.3, 'mosfet');
    box(b, 3, 1.2, 1.6, M.black, 0, 1.1, -2, 0, 'mosfet');
    box(b, 4, 1.6, 2.4, M.black, 0, 1.3, 3, 0, 'mosfet');
    b.position.set(x * 0.6, 4.7, z * 0.6);
    b.rotation.y = Math.atan2(x, z);
    g.add(b);

    if (!lowGraphics) {
      const c = cw ? [M.red, M.wblue] : [M.white, M.black];
      const n = V(x, 0, z).normalize();
      const perp = V(-n.z, 0, n.x);
      c.forEach((mm, idx) => {
        const o = (idx ? 1 : -1) * 1.6;
        wire(
          g,
          [
            [x - n.x * 4.5 + perp.x * o, -11, z - n.z * 4.5 + perp.z * o],
            [x - n.x * 9 + perp.x * o, -8, z - n.z * 9 + perp.z * o],
            [x - n.x * 10.5 + perp.x * o * 2.2, 1, z - n.z * 10.5 + perp.z * o * 2.2],
            [x * 0.68 + perp.x * o * 1.7, 5.6, z * 0.68 + perp.z * o * 1.7],
          ],
          mm,
          0.55,
          'day'
        );
      });
      wire(
        g,
        [
          [x * 0.5 + perp.x * 1.5, 5.4, z * 0.5 + perp.z * 1.5],
          [x * 0.42, 9, z * 0.42],
          [Math.sign(x) * 12.7, 11.5, z * 0.33],
        ],
        M.yellow,
        0.5,
        'day'
      );
    }
  }

  // MPU6050, mạch tăng áp, ESP32, tụ 470 uF, pin
  box(g, 14, 1.5, 18, M.yellow, 0, 3.8, -9, 0, 'mpu6050');
  box(g, 16, 1.4, 21, M.blue, 0, 5.3, -9, 0.3, 'mpu6050');
  box(g, 4, 1, 4, M.black, 0, 6.4, -9, 0, 'mpu6050');

  box(g, 11, 1.2, 20, M.green, 0, 3.8, 16, 0.3, 'tang-ap');
  box(g, 6, 3, 6, M.dark, 0, 5.8, 18, 0, 'tang-ap');

  for (const x of [-11, 11]) {
    for (const z of [-25, 25]) {
      cyl(g, 1.8, 10, M.white, x, 8, z * 0.9, 1.8, 'khung');
    }
  }

  const espGroup = new T.Group();
  buildEsp(espGroup);
  espGroup.position.set(0, 14, 0);
  g.add(espGroup);

  cyl(g, 3.6, 9, M.dark, 17.8, 11, 6, 3.6, 'tang-ap');
  cyl(g, 3.5, 0.3, M.metal, 17.8, 15.6, 6, 3.5, 'tang-ap');

  box(g, 27, 8, 50, M.bat, 0, -4.6, 2, 1.6, 'pin');
  const st = box(g, 42, 12.6, 9, M.black, 0, -2.4, 2, 1, 'pin');
  st.scale.x = 0.72;

  function updateProps(motorNorms, dt) {
    for (const id of ['m1', 'm2', 'm3', 'm4']) {
      const mVal = motorNorms[id] || 0;
      const dir = motorDirs[id];
      const pg = propGroups[id];
      if (pg) {
        pg.rotation.y += dir * mVal * 48 * dt;
      }
      const sd = spinDiscs[id];
      if (sd) {
        const alpha = Math.max(0, Math.min(1, (mVal - 0.15) / 0.55));
        sd.discMat.opacity = alpha * 0.24;
        sd.ringMat.opacity = alpha * 0.48;
      }
    }
  }

  return { group: g, propGroups, spinDiscs, updateProps };
}
