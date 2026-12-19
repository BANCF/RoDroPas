/**
 * Khung xem mini drone 3D tương tác cho Phòng linh kiện (D04).
 * Dùng bộ vẽ đa giác 3D tô bóng Lambert trên Canvas 2D:
 * - Chạy mượt trên 100% máy tính và điện thoại (không bao giờ lỗi WebGL).
 * - Hỗ trợ kéo để xoay, cuộn để phóng to, bấm vào linh kiện để chọn.
 * - Nút Toàn bộ / Tách rời (bung đúng vector OFF từ tai-nguyen/mo-hinh-3d/scene.js) / Tự xoay.
 */

const SUN_DIR = norm([0.45, 0.78, 0.42]);

const OFFSETS = {
  canh: [0, 46, 0],
  vong: [0, 28, 0],
  esp32: [0, 34, 0],
  mpu6050: [0, 16, 0],
  'tang-ap': [0, 10, 22],
  pin: [0, -30, 0],
  mosfet: [0, 10, 0],
  day: [0, 4, 0],
  'dong-co': [0, 0, 0],
  khung: [0, 0, 0],
};

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(rgb, normal, alpha, isHighlight) {
  const ndl = Math.max(0, dot(normal, SUN_DIR));
  const f = Math.min(1.2, 0.56 + ndl * 0.48);
  let r = Math.min(255, Math.round(rgb[0] * f));
  let g = Math.min(255, Math.round(rgb[1] * f));
  let b = Math.min(255, Math.round(rgb[2] * f));
  if (isHighlight) {
    r = Math.min(255, Math.round(r * 0.85 + 31 * 0.15));
    g = Math.min(255, Math.round(g * 0.85 + 111 * 0.15));
    b = Math.min(255, Math.round(b * 0.85 + 224 * 0.15));
  }
  return alpha >= 0.99 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

const COL = {
  pla: hexToRgb('#eeefe9'),
  plaDark: hexToRgb('#d7d8d2'),
  dark: hexToRgb('#24282f'),
  pcb: hexToRgb('#161b21'),
  metal: hexToRgb('#cdd2d8'),
  gold: hexToRgb('#dfb857'),
  orange: hexToRgb('#ee6a24'),
  propA: hexToRgb('#1f6fe0'),
  propB: hexToRgb('#ff7a1f'),
  green: hexToRgb('#1d754a'),
  blue: hexToRgb('#1c63b8'),
  bat: hexToRgb('#c9d0da'),
  red: hexToRgb('#e02d2d'),
};

export function createPartsViewer(container, { onSelectPart } = {}) {
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.cursor = 'grab';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let width = 640;
  let height = 520;
  let yaw = 0.65;
  let pitch = 0.52;
  let zoom = 1;
  let explodeTarget = 1; // 0 = Toàn bộ, 1 = Tách rời
  let explodeCur = 1;
  let autoRotate = true;
  let selectedId = 'esp32';
  let rafId = 0;
  let lastT = performance.now();
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;
  let partHitBoxes = []; // [{ id, minX, maxX, minY, maxY, depth }]

  function resize() {
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 480;
    width = w;
    height = h;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function setExplode(val) {
    explodeTarget = val ? 1 : 0;
  }
  function setAutoRotate(val) {
    autoRotate = Boolean(val);
  }
  function setSelected(id) {
    selectedId = id;
  }

  function makeProjector() {
    const dist = 255 / zoom;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const camPos = [dist * cp * sy, dist * sp + 8, dist * cp * cy];
    const target = [0, 6, 0];
    const fwd = norm(sub(target, camPos));
    const right = norm(cross(fwd, [0, 1, 0]));
    const up = cross(right, fwd);
    const focal = Math.min(width, height) * 1.15;

    return (p) => {
      const d = sub(p, camPos);
      const cz = dot(d, fwd);
      if (cz <= 1) return null;
      const cx = dot(d, right);
      const cy2 = dot(d, up);
      return [width * 0.5 + (cx / cz) * focal, height * 0.5 - (cy2 / cz) * focal, cz];
    };
  }

  function isMatch(tag) {
    if (!selectedId) return true;
    if (selectedId === 'khung') return tag === 'khung' || tag === 'vong';
    return tag === selectedId;
  }

  function renderFrame() {
    const proj = makeProjector();
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.5, Math.max(width, height) * 0.65);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#eceff3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const faces = [];
    const hitMap = new Map();

    function recordHit(tag, pts2d, depth) {
      const normTag = tag === 'vong' ? 'khung' : tag;
      if (!OFFSETS[tag] || tag === 'day') return;
      let rec = hitMap.get(normTag);
      if (!rec) {
        rec = { id: normTag, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, depth: Infinity };
        hitMap.set(normTag, rec);
      }
      for (const p of pts2d) {
        if (p[0] < rec.minX) rec.minX = p[0];
        if (p[0] > rec.maxX) rec.maxX = p[0];
        if (p[1] < rec.minY) rec.minY = p[1];
        if (p[1] > rec.maxY) rec.maxY = p[1];
      }
      if (depth < rec.depth) rec.depth = depth;
    }

    function pushPoly(tag, worldPts, rgb, stroke = null) {
      const off = OFFSETS[tag] || [0, 0, 0];
      const ox = off[0] * explodeCur;
      const oy = off[1] * explodeCur;
      const oz = off[2] * explodeCur;
      const shifted = worldPts.map((p) => [p[0] + ox, p[1] + oy, p[2] + oz]);
      const pts2d = [];
      let zSum = 0;
      for (const p of shifted) {
        const q = proj(p);
        if (!q) return;
        pts2d.push(q);
        zSum += q[2];
      }
      const e1 = sub(shifted[1], shifted[0]);
      const e2 = sub(shifted[2], shifted[0]);
      const n = norm(cross(e1, e2));
      const matched = isMatch(tag);
      const alpha = selectedId ? (matched ? 1 : 0.2) : 1;
      const hi = selectedId && matched;
      const depth = zSum / pts2d.length;
      faces.push({
        depth,
        pts2d,
        fill: shade(rgb, n, alpha, hi),
        stroke: hi ? 'rgba(31,111,224,0.35)' : stroke,
      });
      recordHit(tag, pts2d, depth);
    }

    function box(tag, cx, cy, cz, w, h, d, ry, rgb) {
      const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
      const c = Math.cos(ry), s = Math.sin(ry);
      const pt = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
      const v = [
        pt(-hw, -hh, -hd), pt(hw, -hh, -hd), pt(hw, -hh, hd), pt(-hw, -hh, hd),
        pt(-hw, hh, -hd), pt(hw, hh, -hd), pt(hw, hh, hd), pt(-hw, hh, hd),
      ];
      pushPoly(tag, [v[4], v[5], v[6], v[7]], rgb);
      pushPoly(tag, [v[0], v[3], v[2], v[1]], rgb);
      pushPoly(tag, [v[0], v[1], v[5], v[4]], rgb);
      pushPoly(tag, [v[2], v[3], v[7], v[6]], rgb);
      pushPoly(tag, [v[1], v[2], v[6], v[5]], rgb);
      pushPoly(tag, [v[3], v[0], v[4], v[7]], rgb);
    }

    function cyl(tag, cx, cy, cz, r, h, segs, rgb) {
      const y0 = cy - h * 0.5, y1 = cy + h * 0.5;
      const b = [], t = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        b.push([cx + Math.cos(a) * r, y0, cz + Math.sin(a) * r]);
        t.push([cx + Math.cos(a) * r, y1, cz + Math.sin(a) * r]);
      }
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        pushPoly(tag, [b[i], b[j], t[j], t[i]], rgb);
      }
      pushPoly(tag, t, rgb);
    }

    function guard(tag, cx, cz, rIn, rOut, y0, y1, segs, rgb) {
      const bo = [], to = [], bi = [], ti = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        bo.push([cx + ca * rOut, y0, cz + sa * rOut]);
        to.push([cx + ca * rOut, y1, cz + sa * rOut]);
        bi.push([cx + ca * rIn, y0, cz + sa * rIn]);
        ti.push([cx + ca * rIn, y1, cz + sa * rIn]);
      }
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        pushPoly(tag, [bo[i], bo[j], to[j], to[i]], rgb);
        pushPoly(tag, [bi[j], bi[i], ti[i], ti[j]], rgb);
        pushPoly(tag, [ti[i], to[i], to[j], ti[j]], rgb);
      }
    }

    function prop(cx, cy, cz, ang, cw) {
      const rgb = cw ? COL.propA : COL.propB;
      cyl('canh', cx, cy, cz, 2.8, 3.6, 8, rgb);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (const side of [1, -1]) {
        const p = (r, w) => [cx + (r * ca - w * sa) * side, cy + (w > 0 ? 0.5 : -0.4), cz + (r * sa + w * ca) * side];
        pushPoly('canh', [p(2.5, -2.2), p(18, -4.6), p(31.5, -1.6), p(31.5, 1.6), p(18, 4.6), p(2.5, 2.2)], rgb);
      }
    }

    // Dựng drone
    const a = 38.9;
    const motors = [
      ['m1', a, a, true, -0.9],
      ['m2', a, -a, false, -0.35],
      ['m3', -a, a, false, 0.95],
      ['m4', -a, -a, true, 0.5],
    ];

    // Pin dưới bụng
    box('pin', 0, -4.6, 2, 27, 8, 50, 0, COL.bat);
    box('pin', 0, -2.4, 2, 30, 12.6, 9, 0, COL.dark);

    // Khung chữ X
    box('khung', 0, 1.5, 0, 38, 3, 58, 0, COL.pla);
    for (const [, x, z, cw, ang] of motors) {
      const ry = Math.atan2(x, z);
      box('khung', x * 0.5, 2, z * 0.5, 9, 4, 52, ry, COL.pla);
      cyl('khung', x, 3, z, 5.8, 8, 10, COL.plaDark);
      cyl('dong-co', x, 5.5, z, 4.3, 18, 12, COL.metal);
      cyl('dong-co', x, 14.8, z, 1.8, 1.2, 8, COL.gold);
      box('mosfet', x * 0.6, 5.2, z * 0.6, 8, 1.4, 11, ry, COL.green);
      box('mosfet', x * 0.6, 6.2, z * 0.6, 3.6, 1.4, 2.2, ry, COL.dark);
      guard('vong', x, z, 34.4, 36.6, 13.5, 22, 18, z < 0 ? COL.orange : COL.pla);
      prop(x, 18, z, ang, cw);
    }

    // MPU6050 & Tăng áp + tụ 470 uF
    box('mpu6050', 0, 4.5, -9, 16, 1.8, 21, 0, COL.blue);
    box('mpu6050', 0, 5.8, -9, 4, 1, 4, 0, COL.dark);
    box('tang-ap', 0, 4.5, 16, 12, 1.6, 20, 0, COL.green);
    cyl('tang-ap', 17.8, 11, 6, 3.6, 9, 10, COL.dark);
    cyl('tang-ap', 17.8, 15.6, 6, 3.5, 0.5, 10, COL.metal);

    // 4 trụ đỡ ESP32
    for (const sx of [-11, 11]) {
      for (const sz of [-22.5, 22.5]) {
        cyl('khung', sx, 8, sz, 1.8, 10, 6, COL.plaDark);
      }
    }

    // Bo ESP32 DevKit V1
    box('esp32', 0, 14, 0, 28, 1.8, 52, 0, COL.pcb);
    box('esp32', 0, 16.5, -11, 15.6, 2.4, 17.5, 0, COL.metal);
    box('esp32', 0, 15.8, 24.5, 8, 2.8, 6, 0, COL.metal);
    box('esp32', -12.7, 15, 0, 2.2, 0.7, 36, 0, COL.gold);
    box('esp32', 12.7, 15, 0, 2.2, 0.7, 36, 0, COL.gold);
    box('esp32', -9.5, 15.5, 3, 2, 1.1, 1.6, 0, COL.red);

    faces.sort((u, v) => v.depth - u.depth);
    for (const f of faces) {
      ctx.beginPath();
      ctx.moveTo(f.pts2d[0][0], f.pts2d[0][1]);
      for (let i = 1; i < f.pts2d.length; i++) ctx.lineTo(f.pts2d[i][0], f.pts2d[i][1]);
      ctx.closePath();
      ctx.fillStyle = f.fill;
      ctx.fill();
      if (f.stroke) {
        ctx.strokeStyle = f.stroke;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    partHitBoxes = Array.from(hitMap.values()).sort((u, v) => u.depth - v.depth);
  }

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (autoRotate && !dragging) yaw += dt * 0.42;
    explodeCur += (explodeTarget - explodeCur) * Math.min(1, dt * 8);
    renderFrame();
  }
  rafId = requestAnimationFrame(loop);

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragMoved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.style.cursor = 'grabbing';
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.hypot(dx, dy) > 3) dragMoved = true;
    yaw -= dx * 0.01;
    pitch = Math.max(-0.2, Math.min(1.25, pitch + dy * 0.008));
    lastX = e.clientX;
    lastY = e.clientY;
  });
  canvas.addEventListener('pointerup', (e) => {
    dragging = false;
    canvas.style.cursor = 'grab';
    canvas.releasePointerCapture?.(e.pointerId);
    if (!dragMoved && onSelectPart) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (const box of partHitBoxes) {
        if (px >= box.minX && px <= box.maxX && py >= box.minY && py <= box.maxY) {
          selectedId = box.id;
          onSelectPart(box.id);
          break;
        }
      }
    }
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom = Math.max(0.65, Math.min(1.8, zoom - e.deltaY * 0.0008));
  }, { passive: false });

  return {
    setExplode,
    setAutoRotate,
    setSelected,
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (canvas.parentNode === container) container.removeChild(canvas);
    },
  };
}
