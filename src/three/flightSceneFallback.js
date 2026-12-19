/**
 * Bộ vẽ 3D phối cảnh dự phòng trên HTML5 Canvas 2D khi trình duyệt không tạo được WebGL.
 * Giữ đúng API của createFlightScene để học sinh vẫn tập bay bình thường trên mọi máy.
 */
const MAX_TRAIL_POINTS = 140;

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
    const dpr = isLow ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const trees = [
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

  const corners = [
    [-1.5, 1.5],
    [-1.5, -1.5],
    [1.5, -1.5],
    [1.5, 1.5],
  ];

  const trail = [];
  let trailTimer = 0;
  let cameraMode = 0;
  let camPos = [0, 1.35, 2.35];
  let camLook = [0, 0.25, 0];
  let lastMission = null;
  let lastTimeSec = 0;
  const propAngles = { m1: 0, m2: 0, m3: 0, m4: 0 };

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

  function makeProjector(pos, look) {
    const forward = norm(sub(look, pos));
    const right = norm(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const focal = (height * 0.5) / Math.tan((52 * Math.PI) / 360);

    return (x, y, z) => {
      const d = [x - pos[0], y - pos[1], z - pos[2]];
      const cz = dot(d, forward);
      if (cz <= 0.12) return null;
      const cx = dot(d, right);
      const cy = dot(d, up);
      return {
        x: width * 0.5 + (cx / cz) * focal,
        y: height * 0.5 - (cy / cz) * focal,
        depth: cz,
        scale: focal / cz,
      };
    };
  }

  function drawLine3D(proj, a, b, color, lineWidth = 1.5, alpha = 1) {
    const pa = proj(a[0], a[1], a[2]);
    const pb = proj(b[0], b[1], b[2]);
    if (!pa || !pb) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawCircle3D(proj, cx, cy, cz, r, color, lineWidth = 2, alpha = 1, fill = null) {
    const segs = 28;
    const pts = [];
    for (let i = 0; i <= segs; i += 1) {
      const t = (i / segs) * Math.PI * 2;
      const p = proj(cx + Math.cos(t) * r, cy, cz + Math.sin(t) * r);
      if (!p) return;
      pts.push(p);
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    ctx.restore();
  }

  function droneLocalToWorld(st, lx, ly, lz) {
    const cr = Math.cos(st.roll);
    const sr = Math.sin(st.roll);
    const cp = Math.cos(st.pitch);
    const sp = Math.sin(st.pitch);
    const cy = Math.cos(st.yaw);
    const sy = Math.sin(st.yaw);

    // Xoay Z (roll) -> X (pitch) -> Y (yaw), khớp thứ tự 'YXZ' của Three.js
    const x1 = lx * cr - ly * sr;
    const y1 = lx * sr + ly * cr;
    const z1 = lz;

    const x2 = x1;
    const y2 = y1 * cp - z1 * sp;
    const z2 = y1 * sp + z1 * cp;

    const x3 = x2 * cy + z2 * sy;
    const y3 = y2;
    const z3 = -x2 * sy + z2 * cy;

    return [st.x + x3, st.y + 0.03 + y3, st.z + z3];
  }

  function render(st, dt) {
    // Cập nhật camera mượt
    let targetPos;
    let targetLook;
    if (cameraMode === 0) {
      targetPos = [
        st.x + Math.sin(st.yaw) * 2.05,
        Math.max(0.45, st.y + 0.85),
        st.z + Math.cos(st.yaw) * 2.05,
      ];
      targetLook = [
        st.x - Math.sin(st.yaw) * 0.4,
        st.y + 0.14,
        st.z - Math.cos(st.yaw) * 0.4,
      ];
    } else {
      targetPos = [0, 1.55, 4.2];
      targetLook = [st.x * 0.65, Math.max(0.18, st.y * 0.8), st.z * 0.65];
    }
    const kPos = Math.min(1, dt * 6.5);
    const kLook = Math.min(1, dt * 9);
    camPos = [lerp(camPos[0], targetPos[0], kPos), lerp(camPos[1], targetPos[1], kPos), lerp(camPos[2], targetPos[2], kPos)];
    camLook = [lerp(camLook[0], targetLook[0], kLook), lerp(camLook[1], targetLook[1], kLook), lerp(camLook[2], targetLook[2], kLook)];

    const proj = makeProjector(camPos, camLook);

    // Nền trời
    ctx.fillStyle = '#cfe4f2';
    ctx.fillRect(0, 0, width, height);

    // Đường chân trời gần đúng theo hướng nhìn
    const horizon = proj(camPos[0] + (camLook[0] - camPos[0]) * 100, 0, camPos[2] + (camLook[2] - camPos[2]) * 100);
    const horizonY = horizon ? Math.max(0, Math.min(height, horizon.y)) : height * 0.4;
    ctx.fillStyle = '#7daa55';
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Lưới 1 m trên sân
    for (let i = -8; i <= 8; i += 1) {
      drawLine3D(proj, [i, 0.005, -8], [i, 0.005, 8], '#ffffff', 1, 0.2);
      drawLine3D(proj, [-8, 0.005, i], [8, 0.005, i], '#ffffff', 1, 0.2);
    }

    // Ô vuông trắng 3 × 3 m
    const sq = 1.5;
    drawLine3D(proj, [-sq, 0.01, -sq], [sq, 0.01, -sq], '#f6f6f2', 3.5, 0.95);
    drawLine3D(proj, [sq, 0.01, -sq], [sq, 0.01, sq], '#f6f6f2', 3.5, 0.95);
    drawLine3D(proj, [sq, 0.01, sq], [-sq, 0.01, sq], '#f6f6f2', 3.5, 0.95);
    drawLine3D(proj, [-sq, 0.01, sq], [-sq, 0.01, -sq], '#f6f6f2', 3.5, 0.95);

    // Điểm xuất phát
    drawCircle3D(proj, 0, 0.012, 0, 0.22, '#ffffff', 2.5, 0.85);

    // Vật thể hỗ trợ theo bài bay
    if (lastMission?.id === 'bai-1') {
      const col = lastMission.b1ReachedAlt ? '#1f9d55' : '#ee6a24';
      drawCircle3D(proj, 0, 0.5, 0, 0.45, col, 3.5, 0.9);
    }
    if (lastMission?.id === 'bai-2') {
      const col = lastMission.b2InsideZone ? '#1f9d55' : '#ee6a24';
      drawCircle3D(proj, 0, 0.015, 0, 0.5, col, 3, 0.85, lastMission.b2InsideZone ? 'rgba(31,157,85,0.16)' : 'rgba(238,106,36,0.1)');
      drawCircle3D(proj, 0, 0.5, 0, 0.5, col, 2.2, 0.75);
      drawCircle3D(proj, 0, 1.5, 0, 0.5, col, 2.2, 0.55);
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        drawLine3D(proj, [Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5], [Math.cos(a) * 0.5, 1.5, Math.sin(a) * 0.5], col, 1.4, 0.45);
      }
    }

    // Hàng cây bên rìa
    const treeDrawList = isLow ? trees.slice(0, 5) : trees;
    treeDrawList
      .map(([x, z, h]) => ({ x, z, h, p: proj(x, 0, z) }))
      .filter((t) => t.p)
      .sort((a, b) => b.p.depth - a.p.depth)
      .forEach(({ x, z, h, p }) => {
        const top = proj(x, h, z);
        if (!top) return;
        const th = Math.max(8, p.y - top.y);
        const tw = th * 0.36;
        ctx.fillStyle = '#7a5a3a';
        ctx.fillRect(p.x - tw * 0.14, p.y - th * 0.32, tw * 0.28, th * 0.32);
        ctx.fillStyle = '#3f7d3a';
        ctx.beginPath();
        ctx.moveTo(p.x, top.y + th * 0.12);
        ctx.lineTo(p.x - tw, p.y - th * 0.26);
        ctx.lineTo(p.x + tw, p.y - th * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4a8c42';
        ctx.beginPath();
        ctx.moveTo(p.x, top.y);
        ctx.lineTo(p.x - tw * 0.78, p.y - th * 0.52);
        ctx.lineTo(p.x + tw * 0.78, p.y - th * 0.52);
        ctx.closePath();
        ctx.fill();
      });

    // 4 cọc góc ô 3 × 3 m
    const isB3 = lastMission?.id === 'bai-3';
    corners.forEach(([x, z], idx) => {
      const num = idx + 1;
      let col = '#f07a20';
      if (isB3) {
        if (num < lastMission.b3NextCorner) col = '#1f9d55';
        else if (num === lastMission.b3NextCorner) {
          col = '#ee6a24';
          drawCircle3D(proj, x, 0.02, z, 0.44, col, 3, 0.4 + 0.45 * Math.abs(Math.sin(lastTimeSec * 4)));
        } else col = '#e5a570';
      }
      const pBase = proj(x, 0, z);
      const pTop = proj(x, 0.32, z);
      if (!pBase || !pTop) return;
      const w = Math.max(5, 0.11 * pBase.scale);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBase.x - w, pBase.y);
      ctx.lineTo(pBase.x + w, pBase.y);
      ctx.closePath();
      ctx.fill();
    });

    // Vệt đường bay mờ dần
    if (st.isAirborne) {
      trailTimer += dt;
      if (trailTimer >= 0.06) {
        trailTimer = 0;
        trail.push([st.x, Math.max(0.02, st.y + 0.02), st.z]);
        if (trail.length > MAX_TRAIL_POINTS) trail.shift();
      }
    }
    for (let i = 1; i < trail.length; i += 1) {
      const alpha = (i / trail.length) * 0.78;
      drawLine3D(proj, trail[i - 1], trail[i], '#1f9bff', 2.8, alpha);
    }

    // Bóng drone dưới mặt đất để dễ căn vị trí
    const shadowAlpha = Math.max(0.08, 0.34 - st.y * 0.08);
    drawCircle3D(proj, st.x, 0.015, st.z, Math.max(0.11, 0.18 - st.y * 0.015), null, 0, shadowAlpha, '#16202b');

    // Mini drone (scale tương đương cảnh 3D để nhìn rõ vòng cam phía trước)
    const arm = 0.095;
    const guardR = 0.085;
    const motors = [
      { id: 'm1', x: arm, z: arm, dir: 1, front: false, cw: true },
      { id: 'm2', x: arm, z: -arm, dir: -1, front: true, cw: false },
      { id: 'm3', x: -arm, z: arm, dir: -1, front: false, cw: false },
      { id: 'm4', x: -arm, z: -arm, dir: 1, front: true, cw: true },
    ];

    motors.forEach((m) => {
      propAngles[m.id] += m.dir * (st.motors[m.id] || 0) * 40 * dt;
    });

    // Khung chữ X
    const pM1 = droneLocalToWorld(st, arm, 0, arm);
    const pM2 = droneLocalToWorld(st, arm, 0, -arm);
    const pM3 = droneLocalToWorld(st, -arm, 0, arm);
    const pM4 = droneLocalToWorld(st, -arm, 0, -arm);
    drawLine3D(proj, pM1, pM4, '#f1f1ee', 6, 1);
    drawLine3D(proj, pM2, pM3, '#f1f1ee', 6, 1);

    // Thân ESP32 + mũi tên hướng đầu (-z)
    const pBack = droneLocalToWorld(st, 0, 0.025, 0.055);
    const pFront = droneLocalToWorld(st, 0, 0.025, -0.055);
    drawLine3D(proj, pBack, pFront, '#1e242b', 9, 1);
    const pNose = droneLocalToWorld(st, 0, 0.032, -0.11);
    drawLine3D(proj, pFront, pNose, '#ee6a24', 3.5, 1);

    // Vẽ 4 vòng bảo vệ và cánh quay theo thứ tự xa -> gần
    motors
      .map((m) => {
        const wc = droneLocalToWorld(st, m.x, 0.022, m.z);
        return { m, wc, p: proj(wc[0], wc[1], wc[2]) };
      })
      .filter((item) => item.p)
      .sort((a, b) => b.p.depth - a.p.depth)
      .forEach(({ m, p }) => {
        const rPx = Math.max(8, guardR * p.scale);
        const rY = Math.max(4, rPx * 0.48);

        // Vòng bảo vệ (2 vòng trước màu cam)
        ctx.save();
        ctx.strokeStyle = m.front ? '#ee6a24' : '#f1f1ee';
        ctx.lineWidth = Math.max(2, rPx * 0.14);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rPx, rY, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Đĩa quay mờ khi động cơ chạy
        const mVal = st.motors[m.id] || 0;
        if (mVal > 0.12) {
          ctx.fillStyle = m.cw ? 'rgba(31,111,224,0.2)' : 'rgba(255,122,31,0.2)';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, rPx * 0.88, rY * 0.88, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Cánh A xanh / Cánh B cam
        const ang = propAngles[m.id];
        const bx = Math.cos(ang) * rPx * 0.82;
        const by = Math.sin(ang) * rY * 0.82;
        ctx.strokeStyle = m.cw ? '#1f6fe0' : '#ff7a1f';
        ctx.lineWidth = Math.max(2.5, rPx * 0.13);
        ctx.beginPath();
        ctx.moveTo(p.x - bx, p.y - by);
        ctx.lineTo(p.x + bx, p.y + by);
        ctx.stroke();

        ctx.fillStyle = '#23262b';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, rPx * 0.12), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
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
