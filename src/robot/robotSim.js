/**
 * Mô phỏng robot 2 bánh vi sai, 5 kênh cảm biến xám đọc trực tiếp pixel ảnh sa bàn
 * và cảm biến siêu âm đo vật cản (theo docs/06-robot-do-line.md mục 2).
 */
import { ROBOT_CONFIG, getSensorOffsetsMm } from '../config/robot.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function gaussianNoise(std) {
  if (std <= 0) return 0;
  // Box-Muller nhanh
  const u1 = Math.max(1e-7, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * std;
}

function rayAABB(ox, oy, dx, dy, minX, minY, maxX, maxY) {
  let tmin = -Infinity;
  let tmax = Infinity;
  if (Math.abs(dx) > 1e-8) {
    const tx1 = (minX - ox) / dx;
    const tx2 = (maxX - ox) / dx;
    tmin = Math.max(tmin, Math.min(tx1, tx2));
    tmax = Math.min(tmax, Math.max(tx1, tx2));
  } else if (ox < minX || ox > maxX) {
    return Infinity;
  }
  if (Math.abs(dy) > 1e-8) {
    const ty1 = (minY - oy) / dy;
    const ty2 = (maxY - oy) / dy;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));
  } else if (oy < minY || oy > maxY) {
    return Infinity;
  }
  if (tmax >= Math.max(0, tmin)) {
    return tmin >= 0 ? tmin : tmax;
  }
  return Infinity;
}

export function createRobotSim(fieldMeta, pixelData = null, options = {}) {
  const cfg = ROBOT_CONFIG;
  const sensorOffsets = getSensorOffsetsMm();

  let meta = fieldMeta;
  let pixels = pixelData; // { width, height, data, channels: 3|4 }
  let rightMotorBias = options.rightMotorBias ?? cfg.rightMotorBias;
  let noiseStd = options.noiseStd ?? cfg.sensorNoiseStd;
  let threshold = cfg.blackThreshold;

  const state = {
    xMm: 0,
    yMm: 0,
    headingRad: 0,
    leftPower: 0,
    rightPower: 0,
    sensors: [240, 240, 240, 240, 240],
    ultrasonicMm: 2000,
    elapsedS: 0,
    buttonPressed: false,
    lcdLines: ['Sẵn sàng'],
    reachedPoints: [],
    outOfBounds: false,
    hitObstacle: false,
    trail: [],
    // Tham số dò line (được khối Khởi tạo dò line đặt)
    lineSpeed: 40,
    leftScale: 1,
    rightScale: 1,
  };

  let trailAccum = 0;

  function setField(nextMeta, nextPixels) {
    meta = nextMeta;
    pixels = nextPixels;
    reset();
  }

  function setRightMotorBias(bias) {
    rightMotorBias = clamp(Number(bias) || 1, 0.7, 1.3);
  }

  function getRightMotorBias() {
    return rightMotorBias;
  }

  function setThreshold(val) {
    threshold = clamp(Math.round(val), 400, 3800);
  }

  function getThreshold() {
    return threshold;
  }

  function reset() {
    const start = meta?.xuat_phat || { x_mm: 200, y_mm: 600, huong_do: 0 };
    state.xMm = start.x_mm;
    state.yMm = start.y_mm;
    state.headingRad = ((start.huong_do || 0) * Math.PI) / 180;
    state.leftPower = 0;
    state.rightPower = 0;
    state.elapsedS = 0;
    state.buttonPressed = false;
    state.lcdLines = ['Sẵn sàng'];
    state.reachedPoints = [];
    state.outOfBounds = false;
    state.hitObstacle = false;
    state.trail = [[state.xMm, state.yMm]];
    state.lineSpeed = 40;
    state.leftScale = 1;
    state.rightScale = 1;
    trailAccum = 0;
    updateSensors();
  }

  function setPose(xMm, yMm, headingRad = state.headingRad) {
    state.xMm = xMm;
    state.yMm = yMm;
    state.headingRad = headingRad;
    updateSensors();
  }

  function setMotors(leftPower, rightPower) {
    state.leftPower = clamp(Number(leftPower) || 0, -100, 100);
    state.rightPower = clamp(Number(rightPower) || 0, -100, 100);
  }

  function getSensorWorldPos(index) {
    const cos = Math.cos(state.headingRad);
    const sin = Math.sin(state.headingRad);
    const fwd = cfg.sensorForwardMm;
    const lat = sensorOffsets[index] ?? 0; // âm = trái, dương = phải (hệ ảnh +x phải, +y xuống)
    return {
      x: state.xMm + cos * fwd - sin * lat,
      y: state.yMm + sin * fwd + cos * lat,
    };
  }

  function sampleDarknessAt(xMm, yMm) {
    if (!pixels || !meta) return 0;
    const { width, height, data, channels = 4 } = pixels;
    const pxCenter = (xMm / meta.rong_mm) * width;
    const pyCenter = (yMm / meta.dai_mm) * height;
    const rPx = Math.max(1, (cfg.sensorApertureRadiusMm / meta.rong_mm) * width);
    const x0 = Math.floor(pxCenter - rPx);
    const x1 = Math.ceil(pxCenter + rPx);
    const y0 = Math.floor(pyCenter - rPx);
    const y1 = Math.ceil(pyCenter + rPx);

    let sumDark = 0;
    let count = 0;
    for (let py = y0; py <= y1; py += 1) {
      if (py < 0 || py >= height) continue;
      for (let px = x0; px <= x1; px += 1) {
        if (px < 0 || px >= width) continue;
        const dx = px + 0.5 - pxCenter;
        const dy = py + 0.5 - pyCenter;
        if (dx * dx + dy * dy > rPx * rPx) continue;
        const idx = (py * width + px) * channels;
        const lum = (data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114) / 255;
        sumDark += 1 - lum;
        count += 1;
      }
    }
    if (count === 0) return 0;
    return clamp(sumDark / count, 0, 1);
  }

  function updateSensors() {
    for (let i = 0; i < cfg.sensorCount; i += 1) {
      const pos = getSensorWorldPos(i);
      const dark = sampleDarknessAt(pos.x, pos.y);
      const base = cfg.sensorWhiteBase + dark * (cfg.sensorBlackBase - cfg.sensorWhiteBase);
      state.sensors[i] = Math.round(clamp(base + gaussianNoise(noiseStd), 0, 4095));
    }

    // Siêu âm phía trước
    const cos = Math.cos(state.headingRad);
    const sin = Math.sin(state.headingRad);
    const ox = state.xMm + cos * cfg.ultrasonicOffsetMm;
    const oy = state.yMm + sin * cfg.ultrasonicOffsetMm;
    let best = cfg.ultrasonicMaxMm;
    if (meta) {
      // Biên sa bàn
      const dBound = rayAABB(ox, oy, cos, sin, 0, 0, meta.rong_mm, meta.dai_mm);
      if (dBound > 0 && dBound < best) best = dBound;
      // Các vật cản
      const obsList = meta.vat_can || [];
      for (const o of obsList) {
        const d = rayAABB(ox, oy, cos, sin, o.x_mm, o.y_mm, o.x_mm + o.rong_mm, o.y_mm + o.dai_mm);
        if (d > 0 && d < best) best = d;
      }
    }
    state.ultrasonicMm = Math.round(clamp(best, cfg.ultrasonicMinMm, cfg.ultrasonicMaxMm));
  }

  function checkCollisionsAndPoints() {
    if (!meta) return;
    if (
      state.xMm < 0 ||
      state.xMm > meta.rong_mm ||
      state.yMm < 0 ||
      state.yMm > meta.dai_mm
    ) {
      state.outOfBounds = true;
    }

    const rHit = 55;
    for (const o of meta.vat_can || []) {
      const cx = clamp(state.xMm, o.x_mm, o.x_mm + o.rong_mm);
      const cy = clamp(state.yMm, o.y_mm, o.y_mm + o.dai_mm);
      if (Math.hypot(state.xMm - cx, state.yMm - cy) < rHit) {
        state.hitObstacle = true;
      }
    }

    for (const pt of meta.diem || []) {
      if (state.reachedPoints.includes(pt.ten)) continue;
      const dist = Math.hypot(state.xMm - pt.x_mm, state.yMm - pt.y_mm);
      if (dist <= (pt.ban_kinh_mm || 80)) {
        state.reachedPoints.push(pt.ten);
      }
    }
  }

  function step(dt) {
    state.elapsedS += dt;
    const vLeft = (state.leftPower / 100) * cfg.maxSpeedMmS;
    const vRight = (state.rightPower / 100) * cfg.maxSpeedMmS * rightMotorBias;
    const v = (vLeft + vRight) * 0.5;
    // Hệ tọa độ ảnh (+x phải, +y xuống): bánh trái nhanh hơn bánh phải => quay CW (+headingRad)
    const omega = (vLeft - vRight) / cfg.wheelBaseMm;

    state.headingRad += omega * dt * 0.5;
    state.xMm += Math.cos(state.headingRad) * v * dt;
    state.yMm += Math.sin(state.headingRad) * v * dt;
    state.headingRad += omega * dt * 0.5;

    trailAccum += dt;
    if (trailAccum >= 0.04) {
      trailAccum = 0;
      const last = state.trail[state.trail.length - 1];
      if (!last || Math.hypot(state.xMm - last[0], state.yMm - last[1]) > 8) {
        state.trail.push([state.xMm, state.yMm]);
        if (state.trail.length > 900) state.trail.shift();
      }
    }

    updateSensors();
    checkCollisionsAndPoints();
  }

  function lcdPrint(text) {
    const str = String(text ?? '');
    state.lcdLines.push(str);
    if (state.lcdLines.length > 3) state.lcdLines.shift();
  }

  function lcdClear() {
    state.lcdLines = [];
  }

  reset();

  return {
    state,
    getMeta: () => meta,
    setField,
    setRightMotorBias,
    getRightMotorBias,
    setThreshold,
    getThreshold,
    setPose,
    setMotors,
    getSensorWorldPos,
    updateSensors,
    step,
    lcdPrint,
    lcdClear,
    reset,
  };
}
