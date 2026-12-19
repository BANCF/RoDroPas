/**
 * Mô hình vật lý bay bước cố định (1/500 s), luật mở khóa và trộn 4 động cơ Quad X
 * theo đúng docs/02-so-lieu-drone.md mục 2, 5, 7.
 *
 * Hệ trục Three.js (đơn vị mét):
 * - +y: lên trời
 * - -z: phía trước (đầu drone)
 * - +x: bên phải drone
 * - pitch > 0: ngửa mũi lên (-z đi lên) => lùi về +z
 * - pitch < 0: chúc mũi xuống (-z đi xuống) => tiến về -z
 * - roll > 0: nghiêng trái (+x đi lên) => trôi sang -x
 * - roll < 0: nghiêng phải (+x đi xuống) => trôi sang +x
 * - yaw: quay quanh trục Y (+yaw quay ngược chiều kim đồng hồ nhìn từ trên = rẽ trái)
 */
import { calcTotalMassG, CONTROLLER, FLIGHT_PHYSICS } from '../config/drone.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const GROUND_Y = 0;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createDronePhysics({ massG = calcTotalMassG() } = {}) {
  const cfg = FLIGHT_PHYSICS;
  const maxThrustTotalN = (4 * cfg.maxThrustPerMotorG * 0.001) * cfg.gravity;
  const maxThrustPerMotorN = (cfg.maxThrustPerMotorG * 0.001) * cfg.gravity;

  const state = {
    massG,
    massKg: massG * 0.001,
    // Vị trí & vận tốc (m, m/s)
    x: 0,
    y: GROUND_Y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    // Góc (rad) và tốc độ góc (rad/s)
    roll: 0,
    pitch: 0,
    yaw: 0,
    rollRate: 0,
    pitchRate: 0,
    yawRate: 0,
    // Trạng thái PID
    rollInt: 0,
    pitchInt: 0,
    prevRollErr: 0,
    prevPitchErr: 0,
    // 4 động cơ (chuẩn hóa 0..1) sau độ trễ bậc 1
    motors: { m1: 0, m2: 0, m3: 0, m4: 0 },
    // Trạng thái khóa / an toàn
    armed: false,
    hasSeenDisarmed: false,
    armBlockedUntilDisarm: false,
    armStatus: 'LOCKED', // LOCKED | ARMED | SIGNAL_LOST
    armWarning: '',
    signalLost: false,
    crashed: false,
    crashReason: '',
    // Thống kê bay
    batteryRemainingS: cfg.flightDurationS,
    batteryEmpty: false,
    overAltitude: false,
    isAirborne: false,
    lastLandingSpeedMs: 0,
    justLanded: false,
    speedMs: 0,
    altitudeM: 0,
  };

  let accumulator = 0;

  function reset() {
    state.x = 0;
    state.y = GROUND_Y;
    state.z = 0;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.roll = 0;
    state.pitch = 0;
    state.yaw = 0;
    state.rollRate = 0;
    state.pitchRate = 0;
    state.yawRate = 0;
    state.rollInt = 0;
    state.pitchInt = 0;
    state.prevRollErr = 0;
    state.prevPitchErr = 0;
    state.motors.m1 = 0;
    state.motors.m2 = 0;
    state.motors.m3 = 0;
    state.motors.m4 = 0;
    state.armed = false;
    state.hasSeenDisarmed = false;
    state.armBlockedUntilDisarm = false;
    state.armStatus = 'LOCKED';
    state.armWarning = '';
    state.signalLost = false;
    state.crashed = false;
    state.crashReason = '';
    state.batteryRemainingS = cfg.flightDurationS;
    state.batteryEmpty = false;
    state.overAltitude = false;
    state.isAirborne = false;
    state.lastLandingSpeedMs = 0;
    state.justLanded = false;
    state.speedMs = 0;
    state.altitudeM = 0;
    accumulator = 0;
  }

  function evaluateArming(channels, signalLost) {
    state.signalLost = Boolean(signalLost);

    if (signalLost) {
      if (state.armed) {
        state.armed = false;
      }
      state.armStatus = 'SIGNAL_LOST';
      state.armWarning = 'Mất sóng quá 0,4 giây! Động cơ đã dừng.';
      return;
    }

    const switchOn = channels.khoa >= CONTROLLER.armThreshold;
    const throttleLow = channels.ga <= CONTROLLER.gaArmMax;

    if (!switchOn) {
      state.hasSeenDisarmed = true;
      state.armBlockedUntilDisarm = false;
      if (state.armed) {
        state.armed = false;
      }
      state.armStatus = 'LOCKED';
      state.armWarning = '';
      return;
    }

    // switchOn === true
    if (state.crashed) {
      state.armed = false;
      state.armStatus = 'LOCKED';
      state.armWarning = 'Drone đã rơi. Nhấn R để đặt lại.';
      return;
    }

    if (!state.hasSeenDisarmed) {
      state.armed = false;
      state.armBlockedUntilDisarm = true;
      state.armStatus = 'LOCKED';
      state.armWarning = 'Phải gạt công tắc về TẮT một lần rồi mới BẬT để mở khóa.';
      return;
    }

    if (!state.armed) {
      if (state.armBlockedUntilDisarm) {
        state.armStatus = 'LOCKED';
        state.armWarning = 'Hãy gạt công tắc về TẮT, đưa ga về 0 rồi BẬT lại.';
        return;
      }
      if (!throttleLow) {
        state.armBlockedUntilDisarm = true;
        state.armStatus = 'LOCKED';
        state.armWarning = 'Không mở khóa được khi ga chưa về 0! Đưa ga xuống rồi gạt lại khóa.';
        return;
      }
      // Mở khóa hợp lệ
      state.armed = true;
      state.rollInt = 0;
      state.pitchInt = 0;
      state.armStatus = 'ARMED';
      state.armWarning = '';
    } else {
      state.armStatus = 'ARMED';
      state.armWarning = '';
    }
  }

  function stepFixed(channels, signalLost, dt) {
    evaluateArming(channels, signalLost);

    if (state.armed) {
      state.batteryRemainingS = Math.max(0, state.batteryRemainingS - dt);
      state.batteryEmpty = state.batteryRemainingS <= 0;
    }

    // Tính lực đẩy mong muốn cho 4 động cơ
    let targetM1 = 0;
    let targetM2 = 0;
    let targetM3 = 0;
    let targetM4 = 0;

    if (state.armed && !state.crashed) {
      const gaNorm = clamp(
        (channels.ga - CONTROLLER.gaMin) / (CONTROLLER.max - CONTROLLER.gaMin),
        0,
        1
      );
      const rollStick = clamp((channels.ngang - CONTROLLER.mid) / 500, -1, 1); // +1 phải
      const pitchStick = clamp((channels.doc - CONTROLLER.mid) / 500, -1, 1); // +1 tiến
      const yawStick = clamp((channels.xoay - CONTROLLER.mid) / 500, -1, 1); // +1 xoay phải

      // Chế độ ANGLE: cần ngang/dọc -> góc nghiêng mong muốn
      // Khi buông cần, targetRoll = 0 và targetPitch = 0 => tự về thăng bằng, KHÔNG giữ vị trí
      const maxAngleRad = cfg.angleStickMaxTiltDeg * DEG2RAD;
      const targetRoll = -rollStick * maxAngleRad; // cần phải (+1) -> nghiêng phải (roll < 0)
      const targetPitch = -pitchStick * maxAngleRad; // cần tiến (+1) -> chúc mũi xuống (pitch < 0)
      const targetYawRate = -yawStick * cfg.maxYawRateDegS * DEG2RAD; // cần xoay phải (+1) -> yaw giảm

      const rollErr = targetRoll - state.roll;
      const pitchErr = targetPitch - state.pitch;

      state.rollInt = clamp(state.rollInt + rollErr * dt, -0.4, 0.4);
      state.pitchInt = clamp(state.pitchInt + pitchErr * dt, -0.4, 0.4);

      const dRoll = (rollErr - state.prevRollErr) / dt;
      const dPitch = (pitchErr - state.prevPitchErr) / dt;
      state.prevRollErr = rollErr;
      state.prevPitchErr = pitchErr;

      // Đầu ra PID (nhỏ, mượt, an toàn cho máy bay nhẹ)
      const rollCmd =
        clamp(
          cfg.pidRollPitch.kp * rollErr +
            cfg.pidRollPitch.ki * state.rollInt +
            cfg.pidRollPitch.kd * dRoll -
            cfg.pidRollPitch.kd * state.rollRate * 0.65,
          -0.45,
          0.45
        );
      const pitchCmd =
        clamp(
          cfg.pidRollPitch.kp * pitchErr +
            cfg.pidRollPitch.ki * state.pitchInt +
            cfg.pidRollPitch.kd * dPitch -
            cfg.pidRollPitch.kd * state.pitchRate * 0.65,
          -0.45,
          0.45
        );
      const yawErr = targetYawRate - state.yawRate;
      const yawCmd = clamp(cfg.pidYaw.kp * yawErr * 0.14, -0.35, 0.35);

      // Khi ga sát 0 trên mặt đất, tắt mixer để cánh đứng yên hoặc quay idle nhẹ
      const mixerActive = gaNorm > 0.03 ? 1 : 0;
      const rMix = rollCmd * mixerActive;
      const pMix = pitchCmd * mixerActive;
      const yMix = yawCmd * mixerActive;

      // Trộn Quad X theo bảng docs/02-so-lieu-drone.md mục 2:
      // m1: Sau phải  (CW,  +x, +z) -> +roll đẩy lên, -pitch (mũi chúi) đẩy lên, CW (+yaw torque phản lực)
      // m2: Trước phải(CCW, +x, -z) -> +roll đẩy lên, +pitch (mũi ngửa) đẩy lên, CCW
      // m3: Sau trái  (CCW, -x, +z) -> -roll đẩy lên, -pitch đẩy lên, CCW
      // m4: Trước trái(CW,  -x, -z) -> -roll đẩy lên, +pitch đẩy lên, CW
      targetM1 = clamp(gaNorm + rMix - pMix + yMix, 0, 1);
      targetM2 = clamp(gaNorm + rMix + pMix - yMix, 0, 1);
      targetM3 = clamp(gaNorm - rMix - pMix - yMix, 0, 1);
      targetM4 = clamp(gaNorm - rMix + pMix + yMix, 0, 1);
    }

    // Độ trễ động cơ bậc 1 (khi tắt khóa/mất sóng thì ngắt nhanh hơn)
    const alpha = state.armed ? dt / (cfg.motorLagS + dt) : dt / (0.01 + dt);
    state.motors.m1 += (targetM1 - state.motors.m1) * alpha;
    state.motors.m2 += (targetM2 - state.motors.m2) * alpha;
    state.motors.m3 += (targetM3 - state.motors.m3) * alpha;
    state.motors.m4 += (targetM4 - state.motors.m4) * alpha;

    // Lực đẩy từng động cơ (N)
    const f1 = state.motors.m1 * maxThrustPerMotorN;
    const f2 = state.motors.m2 * maxThrustPerMotorN;
    const f3 = state.motors.m3 * maxThrustPerMotorN;
    const f4 = state.motors.m4 * maxThrustPerMotorN;
    const totalThrustN = f1 + f2 + f3 + f4;

    // Kiểm tra quá khối lượng 80 g (nếu cấu hình nặng hơn 80 g thì không nhấc nổi)
    const overWeight = state.massG > 80;

    // Mô-men từ lực đẩy 4 động cơ (thể hiện đúng trộn Quad X)
    // rollTorque > 0 khi bên phải (m1, m2) mạnh hơn bên trái (m3, m4) -> nghiêng trái (roll tăng)
    const rollTorque = (f1 + f2 - f3 - f4) * 0.0389;
    // pitchTorque > 0 khi phía trước (m2, m4) mạnh hơn phía sau (m1, m3) -> ngửa mũi (pitch tăng)
    const pitchTorque = (f2 + f4 - f1 - f3) * 0.0389;
    // yawTorque: reaction torque ngược chiều quay cánh (m1, m4 CW => đẩy thân CCW (+yaw))
    const yawTorque = (f1 + f4 - f2 - f3) * cfg.yawTorqueScale;

    if (state.y > GROUND_Y + 0.005 || totalThrustN > state.massKg * cfg.gravity * 0.9) {
      state.rollRate += (rollTorque / cfg.inertiaRollPitch - 3.6 * state.rollRate) * dt;
      state.pitchRate += (pitchTorque / cfg.inertiaRollPitch - 3.6 * state.pitchRate) * dt;
      state.yawRate += (yawTorque / cfg.inertiaYaw - 4.2 * state.yawRate) * dt;

      state.roll += state.rollRate * dt;
      state.pitch += state.pitchRate * dt;
      state.yaw += state.yawRate * dt;

      // Giới hạn góc nghiêng tối đa chế độ ANGLE khi đang mở khóa
      const maxTiltRad = cfg.maxTiltDeg * DEG2RAD;
      if (state.armed) {
        state.roll = clamp(state.roll, -maxTiltRad, maxTiltRad);
        state.pitch = clamp(state.pitch, -maxTiltRad, maxTiltRad);
      }
    } else {
      // Trên mặt đất: ổn định về nằm ngang
      state.rollRate *= 0.85;
      state.pitchRate *= 0.85;
      state.yawRate *= 0.85;
      state.roll *= 0.92;
      state.pitch *= 0.92;
    }

    // Vector lực đẩy hướng lên của thân drone xoay sang hệ thế giới (thứ tự YXZ: yaw -> pitch -> roll)
    const cr = Math.cos(state.roll);
    const sr = Math.sin(state.roll);
    const cp = Math.cos(state.pitch);
    const sp = Math.sin(state.pitch);
    const cy = Math.cos(state.yaw);
    const sy = Math.sin(state.yaw);

    // Trục +y cục bộ trong hệ thân sau pitch (X) và roll (Z):
    // localUp = (-sin(roll)*cos(pitch), cos(roll)*cos(pitch), sin(pitch))
    // Sau đó xoay theo yaw (Y)
    const lx = -sr * cp;
    const ly = cr * cp;
    const lz = sp;

    const wx = lx * cy + lz * sy;
    const wy = ly;
    const wz = -lx * sy + lz * cy;

    let effectiveThrustN = totalThrustN;
    if (overWeight) {
      effectiveThrustN = Math.min(totalThrustN, state.massKg * cfg.gravity * 0.95);
    }

    const ax = (wx * effectiveThrustN) / state.massKg - cfg.linearDrag * state.vx;
    const ay = (wy * effectiveThrustN) / state.massKg - cfg.gravity - cfg.verticalDrag * state.vy;
    const az = (wz * effectiveThrustN) / state.massKg - cfg.linearDrag * state.vz;

    const prevVy = state.vy;
    const wasAirborne = state.isAirborne;

    state.vx += ax * dt;
    state.vy += ay * dt;
    state.vz += az * dt;

    state.x += state.vx * dt;
    state.y += state.vy * dt;
    state.z += state.vz * dt;

    // Va chạm mặt đất
    if (state.y <= GROUND_Y) {
      state.y = GROUND_Y;
      const impactSpeed = Math.abs(Math.min(0, prevVy));
      const tiltDeg = Math.max(Math.abs(state.roll), Math.abs(state.pitch)) * RAD2DEG;

      if (wasAirborne) {
        state.lastLandingSpeedMs = impactSpeed;
        state.justLanded = true;
        if (impactSpeed > cfg.crashSpeedMs) {
          state.crashed = true;
          state.armed = false;
          state.crashReason = `Hạ cánh quá nhanh (${impactSpeed.toFixed(1).replace('.', ',')} m/s > 2,0 m/s)!`;
        } else if (tiltDeg > cfg.crashTiltNearGroundDeg) {
          state.crashed = true;
          state.armed = false;
          state.crashReason = 'Drone nghiêng quá 80° khi chạm đất!';
        }
      }

      if (state.vy < 0) state.vy = 0;
      // Ma sát mặt đất
      state.vx *= 0.88;
      state.vz *= 0.88;
      state.isAirborne = false;
    } else if (state.y > GROUND_Y + 0.08) {
      state.isAirborne = true;
    }

    // Giới hạn phạm vi sân để không bay mất hút
    const maxBound = 12;
    if (Math.abs(state.x) > maxBound) {
      state.x = Math.sign(state.x) * maxBound;
      state.vx *= -0.2;
    }
    if (Math.abs(state.z) > maxBound) {
      state.z = Math.sign(state.z) * maxBound;
      state.vz *= -0.2;
    }

    state.altitudeM = Math.max(0, state.y);
    state.speedMs = Math.hypot(state.vx, state.vy, state.vz);
    state.overAltitude = state.altitudeM > cfg.maxSafeAltitudeM;
  }

  function update(channels, signalLost, frameDt) {
    state.justLanded = false;
    const clampedFrameDt = Math.min(frameDt, 0.05);
    accumulator += clampedFrameDt;
    const step = cfg.fixedDt;
    while (accumulator >= step) {
      stepFixed(channels, signalLost, step);
      accumulator -= step;
    }
    return state;
  }

  return {
    state,
    maxThrustTotalN,
    reset,
    update,
  };
}
