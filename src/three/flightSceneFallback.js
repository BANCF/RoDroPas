/**
 * Bộ vẽ 3D phối cảnh dự phòng trên HTML5 Canvas 2D (Painter's Algorithm + chiếu sáng Lambert
 * + cắt mặt phẳng gần near-plane clipping) khớp sát hình dáng thực tế trong
 * docs/giao-dien-mau/3d_bay.png và tai-nguyen/anh/Drone_chu_thich.png.
 * Dùng khi trình duyệt không tạo được WebGL 2 context.
 */

const MAX_TRAIL_POINTS = 150;
const NEAR_Z = 0.12;
const SUN_DIR = norm([0.42, 0.82, 0.38]);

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
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeColor(rgb, normal, alpha = 1, ambient = 0.56, diffuse = 0.48, specular = 0) {
  const ndl = Math.max(0, dot(normal, SUN_DIR));
  const f = clamp(ambient + ndl * diffuse + specular, 0.25, 1.18);
  const r = Math.min(255, Math.round(rgb[0] * f));
  const g = Math.min(255, Math.round(rgb[1] * f));
  const b = Math.min(255, Math.round(rgb[2] * f));
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

// Bảng màu sát tài liệu thực tế
const COL = {
  pla: hexToRgb('#f1f1ee'),
  plaDark: hexToRgb('#dcdcd7'),
  dark: hexToRgb('#262a30'),
  pcb: hexToRgb('#161a1f'),
  metal: hexToRgb('#cfd3d8'),
  gold: hexToRgb('#deb858'),
  orange: hexToRgb('#ee6a24'),
  propA: hexToRgb('#1f6fe0'),
  propB: hexToRgb('#ff7a1f'),
  greenPcb: hexToRgb('#1d754a'),
  bluePcb: hexToRgb('#1c63b8'),
  bat: hexToRgb('#cdd4de'),
  strap: hexToRgb('#1a1d21'),
  red: hexToRgb('#d6282d'),
  black: hexToRgb('#15171a'),
  yellow: hexToRgb('#f0c419'),
  white: hexToRgb('#f6f6f2'),
  trunk: hexToRgb('#8a6b52'),
  leafLow: hexToRgb('#67a257'),
  leafHigh: hexToRgb('#78b464'),
  coneOrange: hexToRgb('#f07a20'),
  coneGreen: hexToRgb('#3aa85e'),
  coneDim: hexToRgb('#dfaa7c'),
  trail: hexToRgb('#3ea5e8'),
};

export function createFlightSceneFallback(container, { lowGraphics = false } = {}) {
  let isLow = Boolean(lowGraphics);
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let width = 1280;
  let height = 720;

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    width = w;
    height = h;
    const dpr = isLow ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const trees = [
    [-6.2, -8.5, 2.7],
    [-3.6, -9.6, 3.2],
    [-0.9, -9.0, 2.8],
    [2.6, -9.8, 3.3],
    [5.4, -8.6, 2.7],
    [-9.4, -5.0, 3.0],
    [8.0, -6.5, 2.9],
    [-10.2, -1.5, 2.6],
    [9.6, -2.2, 3.1],
    [-1.9, -10.6, 2.5],
  ];

  const corners = [
    [-1.5, 1.5],
    [-1.5, -1.5],
    [1.5, -1.5],
    [1.5, 1.5],
  ];

  const trail = [];
  let trailTimer = 0;
  let cameraMode = 0;
  let camPos = [0, 0.92, 1.85];
  let camLook = [0, 0.14, 0];
  let lastMission = null;
  let lastTimeSec = 0;
  const propAngles = { m1: 0.4, m2: -0.35, m3: 0.9, m4: -0.8 };

  function clearTrail() {
    trail.length = 0;
  }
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
    isLow = Boolean(enabled);
    resize();
  }
  function updateMissionVisuals(missionState, timeSec) {
    lastMission = missionState;
    lastTimeSec = timeSec || 0;
  }

  function makeCamera(pos, look) {
    const forward = norm(sub(look, pos));
    const right = norm(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const focal = (height * 0.5) / Math.tan((48 * Math.PI) / 360);

    function toCam(p) {
      const dx = p[0] - pos[0];
      const dy = p[1] - pos[1];
      const dz = p[2] - pos[2];
      return [
        dx * right[0] + dy * right[1] + dz * right[2],
        dx * up[0] + dy * up[1] + dz * up[2],
        dx * forward[0] + dy * forward[1] + dz * forward[2],
      ];
    }

    function projectCam(c) {
      return [width * 0.5 + (c[0] / c[2]) * focal, height * 0.5 - (c[1] / c[2]) * focal];
    }

    // Cắt đa giác theo mặt phẳng gần cz >= NEAR_Z
    function clipPoly(camPts) {
      const out = [];
      const n = camPts.length;
      for (let i = 0; i < n; i += 1) {
        const a = camPts[i];
        const b = camPts[(i + 1) % n];
        const aIn = a[2] >= NEAR_Z;
        const bIn = b[2] >= NEAR_Z;
        if (aIn) out.push(a);
        if (aIn !== bIn) {
          const t = (NEAR_Z - a[2]) / (b[2] - a[2]);
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR_Z]);
        }
      }
      return out;
    }

    function clipLine(p0, p1) {
      let a = toCam(p0);
      let b = toCam(p1);
      const aIn = a[2] >= NEAR_Z;
      const bIn = b[2] >= NEAR_Z;
      if (!aIn && !bIn) return null;
      if (!aIn) {
        const t = (NEAR_Z - a[2]) / (b[2] - a[2]);
        a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR_Z];
      } else if (!bIn) {
        const t = (NEAR_Z - a[2]) / (b[2] - a[2]);
        b = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR_Z];
      }
      return [projectCam(a), projectCam(b)];
    }

    function projectPoint(p) {
      const c = toCam(p);
      if (c[2] < NEAR_Z) return null;
      const xy = projectCam(c);
      return { x: xy[0], y: xy[1], depth: c[2], scale: focal / c[2] };
    }

    return { pos, forward, toCam, projectCam, clipPoly, clipLine, projectPoint };
  }

  // Tạo bộ đẩy mặt phẳng vào danh sách Painter's Algorithm
  function createFaceQueue(cam) {
    const faces = [];

    function pushPoly(worldPts, fillStyle, strokeStyle = null, strokeWidth = 0, depthBias = 0) {
      const camPts = [];
      for (let i = 0; i < worldPts.length; i += 1) {
        camPts.push(cam.toCam(worldPts[i]));
      }
      const clipped = cam.clipPoly(camPts);
      if (clipped.length < 3) return;
      let zSum = 0;
      const pts2d = new Array(clipped.length);
      for (let i = 0; i < clipped.length; i += 1) {
        zSum += clipped[i][2];
        pts2d[i] = cam.projectCam(clipped[i]);
      }
      faces.push({
        depth: zSum / clipped.length + depthBias,
        pts2d,
        fillStyle,
        strokeStyle,
        strokeWidth,
      });
    }

    function pushLitQuad(worldPts, rgb, alpha = 1, ambient = 0.56, diffuse = 0.48, stroke = null, strokeW = 0, bias = 0, twoSided = false) {
      const e1 = sub(worldPts[1], worldPts[0]);
      const e2 = sub(worldPts[2], worldPts[0]);
      let n = norm(cross(e1, e2));
      if (twoSided && dot(n, cam.forward) > 0) {
        n = [-n[0], -n[1], -n[2]];
      }
      const col = shadeColor(rgb, n, alpha, ambient, diffuse);
      pushPoly(worldPts, col, stroke, strokeW, bias);
    }

    function flush() {
      faces.sort((a, b) => b.depth - a.depth);
      for (let i = 0; i < faces.length; i += 1) {
        const f = faces[i];
        ctx.beginPath();
        ctx.moveTo(f.pts2d[0][0], f.pts2d[0][1]);
        for (let j = 1; j < f.pts2d.length; j += 1) {
          ctx.lineTo(f.pts2d[j][0], f.pts2d[j][1]);
        }
        ctx.closePath();
        if (f.fillStyle) {
          ctx.fillStyle = f.fillStyle;
          ctx.fill();
        }
        if (f.strokeStyle && f.strokeWidth > 0) {
          ctx.strokeStyle = f.strokeStyle;
          ctx.lineWidth = f.strokeWidth;
          ctx.stroke();
        }
      }
      faces.length = 0;
    }

    return { pushPoly, pushLitQuad, flush };
  }

  // Biến đổi tọa độ cục bộ drone (mm -> m * visualScale) sang tọa độ thế giới
  const DRONE_SCALE = 0.0026; // rõ ràng và cân đối trên ô 3×3 m giống 3d_bay.png
  function makeDroneTransform(st) {
    const cr = Math.cos(st.roll);
    const sr = Math.sin(st.roll);
    const cp = Math.cos(st.pitch);
    const sp = Math.sin(st.pitch);
    const cy = Math.cos(st.yaw);
    const sy = Math.sin(st.yaw);
    const baseY = st.y + 0.025;

    return (lxMm, lyMm, lzMm) => {
      const lx = lxMm * DRONE_SCALE;
      const ly = lyMm * DRONE_SCALE;
      const lz = lzMm * DRONE_SCALE;
      // Roll (Z) -> Pitch (X) -> Yaw (Y) khớp 'YXZ'
      const x1 = lx * cr - ly * sr;
      const y1 = lx * sr + ly * cr;
      const z1 = lz;

      const x2 = x1;
      const y2 = y1 * cp - z1 * sp;
      const z2 = y1 * sp + z1 * cp;

      const x3 = x2 * cy + z2 * sy;
      const z3 = -x2 * sy + z2 * cy;

      return [st.x + x3, baseY + y2, st.z + z3];
    };
  }

  // Helper vẽ khối hộp 3D xoay theo góc ry trong hệ cục bộ drone
  function addLocalBox(q, tf, cx, cy, cz, w, h, d, ry, rgb, opts = {}) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const hd = d * 0.5;
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const localCorner = (x, y, z) => tf(cx + x * c + z * s, cy + y, cz - x * s + z * c);

    const v = [
      localCorner(-hw, -hh, -hd),
      localCorner(hw, -hh, -hd),
      localCorner(hw, -hh, hd),
      localCorner(-hw, -hh, hd),
      localCorner(-hw, hh, -hd),
      localCorner(hw, hh, -hd),
      localCorner(hw, hh, hd),
      localCorner(-hw, hh, hd),
    ];

    const alpha = opts.alpha ?? 1;
    const amb = opts.ambient ?? 0.6;
    const dif = opts.diffuse ?? 0.44;
    const bias = opts.bias ?? 0;

    // 6 mặt hộp
    const quads = [
      [v[4], v[5], v[6], v[7]], // trên
      [v[0], v[3], v[2], v[1]], // dưới
      [v[0], v[1], v[5], v[4]], // trước
      [v[2], v[3], v[7], v[6]], // sau
      [v[1], v[2], v[6], v[5]], // phải
      [v[3], v[0], v[4], v[7]], // trái
    ];
    for (let i = 0; i < quads.length; i += 1) {
      q.pushLitQuad(quads[i], rgb, alpha, amb, dif, opts.stroke || null, opts.strokeW || 0, bias, true);
    }
  }

  // Helper vẽ trụ đứng 3D trong hệ cục bộ drone
  function addLocalCylinder(q, tf, cx, cy, cz, rBottom, rTop, h, segs, rgb, opts = {}) {
    const y0 = cy - h * 0.5;
    const y1 = cy + h * 0.5;
    const bot = [];
    const top = [];
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      bot.push(tf(cx + ca * rBottom, y0, cz + sa * rBottom));
      top.push(tf(cx + ca * rTop, y1, cz + sa * rTop));
    }
    const alpha = opts.alpha ?? 1;
    const amb = opts.ambient ?? 0.58;
    const dif = opts.diffuse ?? 0.46;
    const bias = opts.bias ?? 0;
    for (let i = 0; i < segs; i += 1) {
      const j = (i + 1) % segs;
      q.pushLitQuad([bot[i], bot[j], top[j], top[i]], rgb, alpha, amb, dif, null, 0, bias, true);
    }
    q.pushLitQuad(top, rgb, alpha, amb + 0.08, dif * 0.8, null, 0, bias, true);
  }

  // Helper vẽ vành bảo vệ 3D có chiều cao thật (giống tai-nguyen/mo-hinh-3d/scene.js)
  function addPropGuard3D(q, tf, cx, cz, rIn, rOut, y0, y1, segs, rgb) {
    const bOut = [];
    const tOut = [];
    const bIn = [];
    const tIn = [];
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      bOut.push(tf(cx + ca * rOut, y0, cz + sa * rOut));
      tOut.push(tf(cx + ca * rOut, y1, cz + sa * rOut));
      bIn.push(tf(cx + ca * rIn, y0, cz + sa * rIn));
      tIn.push(tf(cx + ca * rIn, y1, cz + sa * rIn));
    }
    for (let i = 0; i < segs; i += 1) {
      const j = (i + 1) % segs;
      // Mặt ngoài
      q.pushLitQuad([bOut[i], bOut[j], tOut[j], tOut[i]], rgb, 1, 0.58, 0.48, null, 0, 0, true);
      // Mặt trong (hơi tối hơn cho rõ chiều sâu)
      q.pushLitQuad([bIn[j], bIn[i], tIn[i], tIn[j]], rgb, 1, 0.45, 0.4, null, 0, 0, true);
      // Viền trên
      q.pushLitQuad([tIn[i], tOut[i], tOut[j], tIn[j]], rgb, 1, 0.72, 0.35, null, 0, 0, true);
    }
  }

  // Vẽ cánh quạt thuôn 65 mm (cánh A xanh dương, cánh B cam)
  function addPropeller3D(q, tf, cx, cy, cz, angle, isCW, motorVal) {
    const rgb = isCW ? COL.propA : COL.propB;
    // Hub
    addLocalCylinder(q, tf, cx, cy, cz, 2.8, 2.4, 3.8, 8, rgb, { ambient: 0.62, diffuse: 0.42 });

    // Nếu quay nhanh -> vẽ đĩa quay mờ + viền màu
    if (motorVal > 0.14) {
      const segs = isLow ? 14 : 20;
      const ringIn = 29;
      const ringOut = 32.5;
      const discPts = [];
      for (let i = 0; i < segs; i += 1) {
        const a = (i / segs) * Math.PI * 2;
        discPts.push(tf(cx + Math.cos(a) * ringIn, cy + 0.3, cz + Math.sin(a) * ringIn));
      }
      const discAlpha = clamp((motorVal - 0.1) * 0.24, 0.06, 0.22);
      q.pushPoly(discPts, `rgba(255,255,255,${discAlpha.toFixed(3)})`, null, 0, -0.002);

      const ringAlpha = clamp((motorVal - 0.1) * 0.55, 0.15, 0.52);
      for (let i = 0; i < segs; i += 1) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const quad = [
          tf(cx + Math.cos(a0) * ringIn, cy + 0.4, cz + Math.sin(a0) * ringIn),
          tf(cx + Math.cos(a0) * ringOut, cy + 0.4, cz + Math.sin(a0) * ringOut),
          tf(cx + Math.cos(a1) * ringOut, cy + 0.4, cz + Math.sin(a1) * ringOut),
          tf(cx + Math.cos(a1) * ringIn, cy + 0.4, cz + Math.sin(a1) * ringIn),
        ];
        q.pushPoly(
          quad,
          `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${ringAlpha.toFixed(3)})`,
          null,
          0,
          -0.003
        );
      }
    }

    // 2 lá cánh thuôn
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const bladeAlpha = motorVal > 0.35 ? 0.52 : 0.94;
    for (const side of [1, -1]) {
      const r0 = 2.5;
      const r1 = 18;
      const r2 = 31.5;
      const w0 = 2.2;
      const w1 = 4.6;
      const w2 = 1.6;
      const pt = (r, w) =>
        tf(
          cx + (r * ca - w * sa) * side,
          cy + (w > 0 ? 0.45 : -0.35),
          cz + (r * sa + w * ca) * side
        );
      const bladePoly = [pt(r0, -w0), pt(r1, -w1), pt(r2, -w2), pt(r2, w2), pt(r1, w1), pt(r0, w0)];
      q.pushLitQuad(bladePoly, rgb, bladeAlpha, 0.65, 0.42, null, 0, -0.004, true);
    }
  }

  // Vẽ cây thông 3D tô bóng (giống 3d_bay.png)
  function addTree3D(q, x, z, h) {
    // Bóng cây trên cỏ
    const shSegs = 10;
    const shPts = [];
    for (let i = 0; i < shSegs; i += 1) {
      const a = (i / shSegs) * Math.PI * 2;
      shPts.push([x - 0.12 + Math.cos(a) * h * 0.25, 0.006, z - 0.08 + Math.sin(a) * h * 0.22]);
    }
    q.pushPoly(shPts, 'rgba(65,105,40,0.18)');

    const segs = isLow ? 6 : 10;
    const addCone = (r, yBase, yTop, rgb) => {
      const apex = [x, yTop, z];
      for (let i = 0; i < segs; i += 1) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const p0 = [x + Math.cos(a0) * r, yBase, z + Math.sin(a0) * r];
        const p1 = [x + Math.cos(a1) * r, yBase, z + Math.sin(a1) * r];
        q.pushLitQuad([p0, p1, apex], rgb, 1, 0.62, 0.46, null, 0, 0, true);
      }
    };

    // Thân cây
    const tr0 = h * 0.052;
    const tr1 = h * 0.038;
    const th = h * 0.34;
    for (let i = 0; i < 6; i += 1) {
      const a0 = (i / 6) * Math.PI * 2;
      const a1 = ((i + 1) / 6) * Math.PI * 2;
      const p0 = [x + Math.cos(a0) * tr0, 0, z + Math.sin(a0) * tr0];
      const p1 = [x + Math.cos(a1) * tr0, 0, z + Math.sin(a1) * tr0];
      const p2 = [x + Math.cos(a1) * tr1, th, z + Math.sin(a1) * tr1];
      const p3 = [x + Math.cos(a0) * tr1, th, z + Math.sin(a0) * tr1];
      q.pushLitQuad([p0, p1, p2, p3], COL.trunk, 1, 0.62, 0.44, null, 0, 0, true);
    }

    // 2 tầng tán
    addCone(h * 0.31, h * 0.3, h * 0.85, COL.leafLow);
    addCone(h * 0.24, h * 0.6, h * 1.12, COL.leafHigh);
  }

  // Vẽ cọc nón 3D góc ô vuông (giống 3d_bay.png)
  function addConeMarker3D(q, x, z, rgb) {
    // Bóng đổ trên cỏ
    q.pushPoly(
      [
        [x - 0.17, 0.006, z - 0.14],
        [x + 0.12, 0.006, z - 0.14],
        [x + 0.12, 0.006, z + 0.12],
        [x - 0.17, 0.006, z + 0.12],
      ],
      'rgba(55,90,35,0.2)'
    );

    // Đế vuông 3D
    const bh = 0.025;
    const bs = 0.135;
    const topBase = [
      [x - bs, bh, z - bs],
      [x + bs, bh, z - bs],
      [x + bs, bh, z + bs],
      [x - bs, bh, z + bs],
    ];
    const botBase = [
      [x - bs, 0, z - bs],
      [x + bs, 0, z - bs],
      [x + bs, 0, z + bs],
      [x - bs, 0, z + bs],
    ];
    q.pushLitQuad(topBase, rgb, 1, 0.66, 0.4, null, 0, 0, true);
    for (let i = 0; i < 4; i += 1) {
      const j = (i + 1) % 4;
      q.pushLitQuad([botBase[i], botBase[j], topBase[j], topBase[i]], rgb, 1, 0.56, 0.44, null, 0, 0, true);
    }

    // Thân nón
    const segs = 12;
    const r = 0.105;
    const apex = [x, 0.31, z];
    for (let i = 0; i < segs; i += 1) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [x + Math.cos(a0) * r, bh, z + Math.sin(a0) * r];
      const p1 = [x + Math.cos(a1) * r, bh, z + Math.sin(a1) * r];
      q.pushLitQuad([p0, p1, apex], rgb, 1, 0.62, 0.48, null, 0, 0, true);
    }
  }

  function drawGroundStrip(q, a, b, halfW, y, fillStyle, bias = 0) {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * halfW;
    const nz = (dx / len) * halfW;
    q.pushPoly(
      [
        [a[0] - nx, y, a[2] - nz],
        [a[0] + nx, y, a[2] + nz],
        [b[0] + nx, y, b[2] + nz],
        [b[0] - nx, y, b[2] - nz],
      ],
      fillStyle,
      null,
      0,
      bias
    );
  }

  function render(st, dt) {
    // Camera mượt, gần giống 3d_bay.png
    let targetPos;
    let targetLook;
    if (cameraMode === 0) {
      targetPos = [
        st.x + Math.sin(st.yaw) * 1.65,
        Math.max(0.42, st.y + 0.72),
        st.z + Math.cos(st.yaw) * 1.65,
      ];
      targetLook = [
        st.x - Math.sin(st.yaw) * 0.45,
        st.y + 0.1,
        st.z - Math.cos(st.yaw) * 0.45,
      ];
    } else {
      targetPos = [0, 1.48, 3.85];
      targetLook = [st.x * 0.68, Math.max(0.16, st.y * 0.8), st.z * 0.68];
    }
    const kPos = Math.min(1, dt * 6.5);
    const kLook = Math.min(1, dt * 9);
    camPos = [lerp(camPos[0], targetPos[0], kPos), lerp(camPos[1], targetPos[1], kPos), lerp(camPos[2], targetPos[2], kPos)];
    camLook = [lerp(camLook[0], targetLook[0], kLook), lerp(camLook[1], targetLook[1], kLook), lerp(camLook[2], targetLook[2], kLook)];

    const cam = makeCamera(camPos, camLook);

    // 1. Bầu trời gradient sáng tự nhiên
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.6);
    skyGrad.addColorStop(0, '#c8e1f4');
    skyGrad.addColorStop(1, '#e1eff8');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Đường chân trời và sân cỏ có sương mù chiều sâu
    const horizonPt = cam.projectPoint([
      camPos[0] + cam.forward[0] * 120,
      0,
      camPos[2] + cam.forward[2] * 120,
    ]);
    const horizonY = horizonPt ? clamp(horizonPt.y, 0, height * 0.9) : height * 0.25;
    const grassGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    grassGrad.addColorStop(0, '#cfe2c2');
    grassGrad.addColorStop(0.18, '#b9d690');
    grassGrad.addColorStop(0.55, '#b2cf86');
    grassGrad.addColorStop(1, '#a0c46c');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // 3. Lưới sân 1 m mờ nhẹ
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.26)';
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i += 1) {
      const l1 = cam.clipLine([i, 0.004, -8], [i, 0.004, 8]);
      if (l1) {
        ctx.beginPath();
        ctx.moveTo(l1[0][0], l1[0][1]);
        ctx.lineTo(l1[1][0], l1[1][1]);
        ctx.stroke();
      }
      const l2 = cam.clipLine([-8, 0.004, i], [8, 0.004, i]);
      if (l2) {
        ctx.beginPath();
        ctx.moveTo(l2[0][0], l2[0][1]);
        ctx.lineTo(l2[1][0], l2[1][1]);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 4. Đưa toàn bộ vật thể mặt sân vào hàng đợi mặt phẳng (sân trước)
    const groundQ = createFaceQueue(cam);
    const sq = 1.5;
    const lw = 0.032;
    drawGroundStrip(groundQ, [-sq - lw, 0, -sq], [sq + lw, 0, -sq], lw, 0.008, '#f6f6f2');
    drawGroundStrip(groundQ, [-sq - lw, 0, sq], [sq + lw, 0, sq], lw, 0.008, '#f6f6f2');
    drawGroundStrip(groundQ, [-sq, 0, -sq], [-sq, 0, sq], lw, 0.008, '#f6f6f2');
    drawGroundStrip(groundQ, [sq, 0, -sq], [sq, 0, sq], lw, 0.008, '#f6f6f2');

    // Vòng xuất phát tâm (0, 0)
    const homeSegs = 24;
    for (let i = 0; i < homeSegs; i += 1) {
      const a0 = (i / homeSegs) * Math.PI * 2;
      const a1 = ((i + 1) / homeSegs) * Math.PI * 2;
      drawGroundStrip(
        groundQ,
        [Math.cos(a0) * 0.22, 0, Math.sin(a0) * 0.22],
        [Math.cos(a1) * 0.22, 0, Math.sin(a1) * 0.22],
        0.015,
        0.009,
        'rgba(255,255,255,0.78)'
      );
    }

    // Vệt đường bay dạng dải băng xanh giống 3d_bay.png
    if (st.isAirborne) {
      trailTimer += dt;
      if (trailTimer >= 0.06) {
        trailTimer = 0;
        trail.push([st.x, Math.max(0.03, st.y + 0.025), st.z]);
        if (trail.length > MAX_TRAIL_POINTS) trail.shift();
      }
    }
    for (let i = 1; i < trail.length; i += 1) {
      const a = trail[i - 1];
      const b = trail[i];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz) || 1;
      const hw = 0.032;
      const nx = (-dz / len) * hw;
      const nz = (dx / len) * hw;
      const alpha = (i / trail.length) * 0.72;
      groundQ.pushPoly(
        [
          [a[0] - nx, a[1], a[2] - nz],
          [a[0] + nx, a[1], a[2] + nz],
          [b[0] + nx, b[1], b[2] + nz],
          [b[0] - nx, b[1], b[2] - nz],
        ],
        `rgba(${COL.trail[0]},${COL.trail[1]},${COL.trail[2]},${alpha.toFixed(3)})`
      );
    }

    // Vòng đáy Bài 2 & vòng nhấp nháy cọc tiếp theo Bài 3
    if (lastMission?.id === 'bai-2') {
      const colRgb = lastMission.b2InsideZone ? COL.coneGreen : COL.orange;
      const segs = 28;
      const pts = [];
      for (let i = 0; i < segs; i += 1) {
        const a = (i / segs) * Math.PI * 2;
        pts.push([Math.cos(a) * 0.5, 0.011, Math.sin(a) * 0.5]);
      }
      groundQ.pushPoly(
        pts,
        `rgba(${colRgb[0]},${colRgb[1]},${colRgb[2]},${lastMission.b2InsideZone ? 0.22 : 0.12})`
      );
    }
    if (lastMission?.id === 'bai-3' && lastMission.b3NextCorner <= 4) {
      const c = corners[lastMission.b3NextCorner - 1];
      const pulse = 0.35 + 0.45 * Math.abs(Math.sin(lastTimeSec * 4));
      for (let i = 0; i < 20; i += 1) {
        const a0 = (i / 20) * Math.PI * 2;
        const a1 = ((i + 1) / 20) * Math.PI * 2;
        drawGroundStrip(
          groundQ,
          [c[0] + Math.cos(a0) * 0.44, 0, c[1] + Math.sin(a0) * 0.44],
          [c[0] + Math.cos(a1) * 0.44, 0, c[1] + Math.sin(a1) * 0.44],
          0.025,
          0.012,
          `rgba(238,106,36,${pulse.toFixed(3)})`
        );
      }
    }

    // Bóng đổ mềm dưới drone ngay mặt đất
    const shScale = Math.max(0.55, 1 - st.y * 0.16);
    const shAlpha = Math.max(0.1, 0.34 - st.y * 0.09);
    const shSegs = 16;
    const shPts = [];
    for (let i = 0; i < shSegs; i += 1) {
      const a = (i / shSegs) * Math.PI * 2;
      shPts.push([st.x + Math.cos(a) * 0.24 * shScale, 0.01, st.z + Math.sin(a) * 0.24 * shScale]);
    }
    groundQ.pushPoly(shPts, `rgba(28,46,24,${shAlpha.toFixed(3)})`);
    groundQ.flush();

    // 5. Vật thể 3D trong không gian (cây, cọc, vùng bài bay)
    const objQ = createFaceQueue(cam);
    const treeList = isLow ? trees.slice(0, 5) : trees;
    for (let i = 0; i < treeList.length; i += 1) {
      addTree3D(objQ, treeList[i][0], treeList[i][1], treeList[i][2]);
    }

    const isB3 = lastMission?.id === 'bai-3';
    for (let i = 0; i < corners.length; i += 1) {
      const num = i + 1;
      let rgb = COL.coneGreen;
      if (isB3) {
        if (num < lastMission.b3NextCorner) rgb = COL.coneGreen;
        else if (num === lastMission.b3NextCorner) rgb = COL.orange;
        else rgb = COL.coneDim;
      } else if (i >= 2) {
        rgb = COL.coneOrange;
      }
      addConeMarker3D(objQ, corners[i][0], corners[i][1], rgb);
    }

    // Vòng mục tiêu độ cao 0,5 m (Bài 1)
    if (lastMission?.id === 'bai-1') {
      const col = lastMission.b1ReachedAlt ? '#1f9d55' : '#ee6a24';
      const segs = 24;
      for (let i = 0; i < segs; i += 1) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        drawGroundStrip(
          objQ,
          [Math.cos(a0) * 0.48, 0, Math.sin(a0) * 0.48],
          [Math.cos(a1) * 0.48, 0, Math.sin(a1) * 0.48],
          0.022,
          0.5,
          col
        );
      }
    }

    // Trụ mờ đứng yên (Bài 2)
    if (lastMission?.id === 'bai-2') {
      const colRgb = lastMission.b2InsideZone ? COL.coneGreen : COL.orange;
      const segs = 20;
      const wallAlpha = lastMission.b2InsideZone ? 0.14 : 0.08;
      for (let i = 0; i < segs; i += 1) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        objQ.pushPoly(
          [
            [Math.cos(a0) * 0.5, 0.5, Math.sin(a0) * 0.5],
            [Math.cos(a1) * 0.5, 0.5, Math.sin(a1) * 0.5],
            [Math.cos(a1) * 0.5, 1.5, Math.sin(a1) * 0.5],
            [Math.cos(a0) * 0.5, 1.5, Math.sin(a0) * 0.5],
          ],
          `rgba(${colRgb[0]},${colRgb[1]},${colRgb[2]},${wallAlpha})`
        );
      }
    }
    objQ.flush();

    // 6. Vẽ Mini Drone 3D chi tiết riêng (sắp xếp theo chiều sâu để không bị xuyên cắt mặt sân)
    const droneQ = createFaceQueue(cam);
    const tf = makeDroneTransform(st);
    const a = 38.9;
    const motors = [
      { id: 'm1', x: a, z: a, cw: true, front: false, dir: 1 },
      { id: 'm2', x: a, z: -a, cw: false, front: true, dir: -1 },
      { id: 'm3', x: -a, z: a, cw: false, front: false, dir: -1 },
      { id: 'm4', x: -a, z: -a, cw: true, front: true, dir: 1 },
    ];
    for (let i = 0; i < motors.length; i += 1) {
      const m = motors[i];
      propAngles[m.id] += m.dir * (st.motors[m.id] || 0) * 44 * dt;
    }

    // Pin LiPo bạc dưới bụng + dây đai đen + giắc trắng + 2 dây nguồn
    addLocalBox(droneQ, tf, 0, -4.6, 2, 27, 8, 50, 0, COL.bat, { ambient: 0.65, diffuse: 0.38 });
    addLocalBox(droneQ, tf, 0, -2.4, 2, 30, 12.6, 9, 0, COL.strap);
    addLocalBox(droneQ, tf, 7, 1, 33, 8, 4.6, 7, 0, COL.white);

    // Khung chữ X PLA trắng
    addLocalBox(droneQ, tf, 0, 1.5, 0, 38, 3, 58, 0, COL.pla, { ambient: 0.66, diffuse: 0.36 });
    for (let i = 0; i < motors.length; i += 1) {
      const m = motors[i];
      const ry = Math.atan2(m.x, m.z);
      addLocalBox(droneQ, tf, m.x * 0.5, 2, m.z * 0.5, 9, 4, 52, ry, COL.pla, { ambient: 0.65, diffuse: 0.38 });
      // Ống giữ động cơ & động cơ 8520 kim loại bạc
      addLocalCylinder(droneQ, tf, m.x, 4.5, m.z, 5.8, 5.8, 8, 10, COL.plaDark);
      addLocalCylinder(droneQ, tf, m.x, 5.5, m.z, 4.3, 4.3, 18, 10, COL.metal, { ambient: 0.62, diffuse: 0.45 });
      addLocalCylinder(droneQ, tf, m.x, 14.8, m.z, 1.7, 1.7, 1.2, 8, COL.gold);

      // Mạch MOSFET xanh lá trên từng tay đòn
      addLocalBox(droneQ, tf, m.x * 0.6, 4.7, m.z * 0.6, 8, 1.4, 11, ry, COL.greenPcb);
      addLocalBox(droneQ, tf, m.x * 0.6, 5.8, m.z * 0.6, 3.6, 1.4, 2.2, ry, COL.black);
    }

    // MPU6050 xanh dương (trước dưới ESP32) + mạch tăng áp xanh lá (sau) + tụ đen 470 uF
    addLocalBox(droneQ, tf, 0, 4.5, -9, 16, 1.8, 21, 0, COL.bluePcb);
    addLocalBox(droneQ, tf, 0, 4.5, 16, 12, 1.6, 20, 0, COL.greenPcb);
    addLocalCylinder(droneQ, tf, 17.8, 11, 6, 3.6, 3.6, 9, 10, COL.dark);
    addLocalCylinder(droneQ, tf, 17.8, 15.6, 6, 3.5, 3.5, 0.5, 10, COL.metal);

    // 4 trụ đỡ ESP32
    for (const sx of [-11, 11]) {
      for (const sz of [-22.5, 22.5]) {
        addLocalCylinder(droneQ, tf, sx, 8, sz, 1.8, 1.8, 10, 6, COL.white);
      }
    }

    // Bo mạch ESP32 DevKit V1 đen + vỏ chắn sóng kim loại bạc + cổng USB + 2 dải chân vàng + LED đỏ
    addLocalBox(droneQ, tf, 0, 14, 0, 28, 1.8, 52, 0, COL.pcb);
    addLocalBox(droneQ, tf, 0, 16.5, -11, 15.6, 2.4, 17.5, 0, COL.metal, { ambient: 0.68, diffuse: 0.4 });
    addLocalBox(droneQ, tf, 0, 15.8, 24.5, 8, 2.8, 6, 0, COL.metal);
    addLocalBox(droneQ, tf, -12.7, 15, 0, 2.2, 0.7, 36, 0, COL.gold);
    addLocalBox(droneQ, tf, 12.7, 15, 0, 2.2, 0.7, 36, 0, COL.gold);
    addLocalBox(droneQ, tf, -9.5, 15.5, 3, 2, 1.1, 1.6, 0, COL.red, { ambient: 0.95, diffuse: 0.2 });

    // 4 vòng bảo vệ cánh 3D dạng vành đứng (2 vòng trước cam #ee6a24, 2 vòng sau trắng)
    const guardSegs = isLow ? 12 : 18;
    for (let i = 0; i < motors.length; i += 1) {
      const m = motors[i];
      const gCol = m.front ? COL.orange : COL.pla;
      addPropGuard3D(droneQ, tf, m.x, m.z, 34.4, 36.6, 13.5, 22, guardSegs, gCol);
      // 3 thanh nan nối vòng bảo vệ vào động cơ
      for (let k = 0; k < 3; k += 1) {
        const ang = Math.atan2(m.x, m.z) + Math.PI / 3 + (k * 2 * Math.PI) / 3;
        const pIn = tf(m.x + Math.sin(ang) * 5.2, 5.5, m.z + Math.cos(ang) * 5.2);
        const pOut = tf(m.x + Math.sin(ang) * 35.4, 15.2, m.z + Math.cos(ang) * 35.4);
        const dx = pOut[0] - pIn[0];
        const dz = pOut[2] - pIn[2];
        const l = Math.hypot(dx, dz) || 1;
        const nx = (-dz / l) * 0.004;
        const nz = (dx / l) * 0.004;
        droneQ.pushLitQuad(
          [
            [pIn[0] - nx, pIn[1], pIn[2] - nz],
            [pIn[0] + nx, pIn[1], pIn[2] + nz],
            [pOut[0] + nx, pOut[1], pOut[2] + nz],
            [pOut[0] - nx, pOut[1], pOut[2] - nz],
          ],
          gCol,
          1,
          0.62,
          0.4,
          null,
          0,
          0,
          true
        );
      }
      // Cánh quạt 65 mm quay theo tốc độ động cơ thật
      addPropeller3D(droneQ, tf, m.x, 18.2, m.z, propAngles[m.id], m.cw, st.motors[m.id] || 0);
    }

    droneQ.flush();
  }

  function dispose() {
    window.removeEventListener('resize', resize);
    if (canvas.parentNode === container) {
      container.removeChild(canvas);
    }
  }

  return {
    clearTrail,
    setCameraMode,
    toggleCameraMode,
    getCameraModeLabel,
    setLowGraphicsMode,
    updateMissionVisuals,
    render,
    resize,
    dispose,
    isFallback: true,
  };
}
