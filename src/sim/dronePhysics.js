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

function applyExpo(x, expo) {
  return x * (1 - expo) + x * x * x * expo;
}

/**
 * Throttle Expo cho chế độ tự chế (ANGLE thuần):
 * Làm phẳng độ dốc quanh điểm treo (hoverThrottleNorm) để học sinh chỉnh ga tinh tế.
 */
function applyThrottleExpo(normGa, hoverNorm) {
  const x = clamp(normGa, 0, 1);
  if (x <= 0) return 0;
  // Đường cong bậc 3 mượt giữ f(0)=0, f(1)=1, và giảm độ dốc quanh x=hoverNorm
  const d = x - hoverNorm;
  const shaped = hoverNorm + d * (0.55 + 0.45 * Math.min(1, (d * d) / 0.2));
  return clamp(shaped, 0, 1);
}

export function createDronePhysics({ massG = calcTotalMassG(), maxThrustPerMotorG = FLIGHT_PHYSICS.maxThrustPerMotorG } = {}) {
  const cfg = FLIGHT_PHYSICS;
  const maxThrustTotalN = (4 * maxThrustPerMotorG * 0.001) * cfg.gravity;
  const maxThrustPerMotorN = (maxThrustPerMotorG * 0.001) * cfg.gravity;
  const hoverThrustNorm = clamp(
    (massG * 0.001 * cfg.gravity) / maxThrustTotalN,
    0.2,
    0.9
  );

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
    // Lỗi lắp ráp tự do (D06)
    faults: {},
    faultTriggered: null, // { key, step, title, reason }
    capBrownoutTimerS: 0,
    // Thống kê bay
    flightMode: 'manual',
    targetAltitudeM: 0,
    altHoldActive: false,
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
    state.faultTriggered = null;
    state.capBrownoutTimerS = 0;
    state.batteryRemainingS = cfg.flightDurationS;
    state.targetAltitudeM = 0;
    state.altHoldActive = false;
    state.batteryEmpty = false;
    state.overAltitude = false;
    state.isAirborne = false;
    state.lastLandingSpeedMs = 0;
    state.justLanded = false;
    state.speedMs = 0;
    state.altitudeM = 0;
    accumulator = 0;
  }

  function evaluateArming(channels, signalLost, mode) {
    state.signalLost = Boolean(signalLost);

    if (signalLost) {
      if (state.armed) {
        state.armed = false;
        state.altHoldActive = false;
      }
      state.armStatus = 'SIGNAL_LOST';
      state.armWarning = 'Mất sóng quá 0,4 giây! Động cơ đã dừng.';
      return;
    }

    const switchOn = channels.khoa >= CONTROLLER.armThreshold;
    const f = state.faults || {};

    // Lỗi diode ngược: chập mạch ngay, không cho bay
    if (f.reversedDiode) {
      state.armed = false;
      state.armStatus = 'LOCKED';
      state.armWarning = 'Mạch bị chập, rút pin ngay! (Diode SS14 lắp ngược)';
      state.faultTriggered = {
        key: 'reversedDiode',
        step: 3,
        title: 'Mạch bị chập, rút pin ngay!',
        reason: 'Diode SS14 bị lắp ngược làm chập nguồn khi cắm pin. Quay lại Bước 3 để sửa.',
      };
      return;
    }

    // Ở chế độ Thi đấu (Mode 2 Giữ độ cao): cần trái ở giữa (~1500) hoặc kéo xuống đều an toàn để mở khóa
    // Ở chế độ Tự chế (ANGLE thuần): bắt buộc ga <= 1020 theo docs/02-so-lieu-drone.md
    const throttleLow =
      mode === 'competition'
        ? channels.ga <= CONTROLLER.mid + 25
        : channels.ga <= CONTROLLER.gaArmMax;

    if (!switchOn) {
      state.hasSeenDisarmed = true;
      state.armBlockedUntilDisarm = false;
      if (state.armed) {
        state.armed = false;
        state.altHoldActive = false;
      }
      state.armStatus = 'LOCKED';
      state.armWarning = '';
      return;
    }

    // switchOn === true
    if (state.crashed) {
      state.armed = false;
      state.altHoldActive = false;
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
        state.armWarning =
          mode === 'competition'
            ? 'Hãy gạt công tắc về TẮT, buông phím W rồi BẬT lại.'
            : 'Hãy gạt công tắc về TẮT, đưa ga về 0 rồi BẬT lại.';
        return;
      }
      if (!throttleLow) {
        state.armBlockedUntilDisarm = true;
        state.armStatus = 'LOCKED';
        state.armWarning =
          mode === 'competition'
            ? 'Không mở khóa được khi đang đẩy tăng ga! Buông phím W rồi gạt lại khóa.'
            : 'Không mở khóa được khi ga chưa về 0! Đưa ga xuống rồi gạt lại khóa.';
        return;
      }
      // Mở khóa hợp lệ
      state.armed = true;
      state.targetAltitudeM = Math.max(0, state.y);
      state.altHoldActive = false;
      state.rollInt = 0;
      state.pitchInt = 0;
      state.armStatus = 'ARMED';
      state.armWarning = '';
    } else {
      state.armStatus = 'ARMED';
      state.armWarning = '';
    }
  }

  function stepFixed(channels, signalLost, dt, mode, isKeyboard) {
    state.flightMode = mode;
    const f = state.faults || {};
    evaluateArming(channels, signalLost, mode);

    if (state.armed) {
      state.batteryRemainingS = Math.max(0, state.batteryRemainingS - dt);
      state.batteryEmpty = state.batteryRemainingS <= 0;
    }

    // Tính lực đẩy mong muốn cho 4 động cơ
    let targetM1 = 0;
    let targetM2 = 0;
    let targetM3 = 0;
    let targetM4 = 0;

    // Lỗi thiếu điện trở 10 kΩ: động cơ 1 tự quay ngay khi mới cắm pin dù đang KHÓA
    if (f.missingResistor10k && !state.armed && !state.crashed) {
      targetM1 = 0.25;
      state.faultTriggered = {
        key: 'missingResistor10k',
        step: 3,
        title: 'Động cơ 1 tự quay dù đang KHÓA!',
        reason: 'Thiếu điện trở kéo xuống 10 kΩ ở chân G MOSFET làm chân thả nổi lúc mới bật nguồn.',
      };
    }

    // Lỗi thiếu tụ 470 uF: tăng ga mạnh -> ESP32 tự khởi động lại, ngắt động cơ 1 giây rồi rơi
    if (state.capBrownoutTimerS > 0) {
      state.capBrownoutTimerS = Math.max(0, state.capBrownoutTimerS - dt);
    } else if (f.missingCap470 && state.armed && channels.ga > 1580 && state.altitudeM > 0.15) {
      state.capBrownoutTimerS = 1.0;
      state.faultTriggered = {
        key: 'missingCap470',
        step: 8,
        title: 'ESP32 bị sụt áp và khởi động lại!',
        reason: 'Thiếu tụ 470 µF lọc nguồn 5 V. Khi tăng ga mạnh, động cơ dừng 1 giây rồi drone rơi.',
      };
    }

    if (state.armed && !state.crashed && state.capBrownoutTimerS <= 0) {
      const rollStick = applyExpo(clamp((channels.ngang - CONTROLLER.mid) / 500, -1, 1), cfg.stickExpo); // +1 phải
      const pitchStick = applyExpo(clamp((channels.doc - CONTROLLER.mid) / 500, -1, 1), cfg.stickExpo); // +1 tiến
      const yawStick = applyExpo(clamp((channels.xoay - CONTROLLER.mid) / 500, -1, 1), cfg.stickExpo); // +1 xoay phải

      let gaNorm = 0;
      let mixerActive = 1;

      if (mode === 'competition') {
        // Chuẩn thi đấu Mode 2 Giữ độ cao (kiến trúc AltHold chuẩn ArduPilot / DJI / Enjoy AI):
        // - Khi đẩy W/S (|gaDelta| > 20): điều khiển trực tiếp vận tốc đứng, đồng bộ targetAltitudeM
        // - Khi buông W/S: khóa độ cao mục tiêu bằng PID
        const gaDelta = channels.ga - CONTROLLER.mid;
        const isManualClimb = Math.abs(gaDelta) > 20;
        let climbCmd = 0;

        if (gaDelta > 20) {
          const u = clamp((gaDelta - 20) / 480, 0, 1);
          climbCmd = u * cfg.altHoldClimbRateMs;
          state.altHoldActive = true;
          state.targetAltitudeM = clamp(state.y + state.vy * 0.12, 0, 3.0);
        } else if (gaDelta < -20) {
          const u = clamp((-gaDelta - 20) / 480, 0, 1);
          climbCmd = -u * cfg.altHoldDescendRateMs;
          state.targetAltitudeM = clamp(state.y + state.vy * 0.12, 0, 3.0);
          if (state.y <= GROUND_Y + 0.004) {
            state.altHoldActive = false;
            state.targetAltitudeM = 0;
          }
        }

        if (state.altHoldActive) {
          const tiltCos = Math.max(0.75, Math.cos(state.roll) * Math.cos(state.pitch));
          const accCmd = isManualClimb
            ? cfg.altHoldKd * (climbCmd - state.vy)
            : cfg.altHoldKp * (state.targetAltitudeM - state.y) - cfg.altHoldKd * state.vy;
          const requiredAccel = clamp(cfg.gravity + accCmd, 0.25 * cfg.gravity, 1.75 * cfg.gravity);
          const totalThrustNeeded = (state.massKg * requiredAccel) / tiltCos;
          gaNorm = clamp(totalThrustNeeded / maxThrustTotalN, 0.05, 0.92);
        } else {
          gaNorm = 0;
          mixerActive = 0;
        }
      } else {
        // Chế độ tự chế (ANGLE thuần đúng docs/02-so-lieu-drone.md)
        const rawGa = clamp(
          (channels.ga - CONTROLLER.gaMin) / (CONTROLLER.max - CONTROLLER.gaMin),
          0,
          1
        );
        gaNorm = applyThrottleExpo(rawGa, hoverThrustNorm);
        mixerActive = rawGa > 0.03 ? 1 : 0;
      }

      // Chế độ ANGLE: cần ngang/dọc -> góc nghiêng mong muốn
      // Khi buông cần, targetRoll = 0 và targetPitch = 0 => tự về thăng bằng, KHÔNG giữ vị trí GPS
      const maxTiltDeg =
        mode === 'competition' ? cfg.competitionMaxTiltDeg : cfg.manualMaxTiltDeg;
      const maxAngleRad = maxTiltDeg * DEG2RAD;
      const maxYawDegS = isKeyboard ? cfg.keyboardYawRateDegS : cfg.maxYawRateDegS;

      const targetRoll = -rollStick * maxAngleRad; // cần phải (+1) -> nghiêng phải (roll < 0)
      const targetPitch = -pitchStick * maxAngleRad; // cần tiến (+1) -> chúc mũi xuống (pitch < 0)
      const targetYawRate = -yawStick * maxYawDegS * DEG2RAD; // cần xoay phải (+1) -> yaw giảm

      // Lỗi xoay sai hướng cảm biến MPU6050: đảo dấu phản hồi cân bằng -> càng sửa càng nghiêng rồi lật
      const mpuSign = f.rotatedMpu ? -1 : 1;
      const rollErr = targetRoll - state.roll * mpuSign;
      const pitchErr = targetPitch - state.pitch * mpuSign;

      state.rollInt = clamp(state.rollInt + rollErr * dt, -0.4, 0.4);
      state.pitchInt = clamp(state.pitchInt + pitchErr * dt, -0.4, 0.4);

      const dRoll = (rollErr - state.prevRollErr) / dt;
      const dPitch = (pitchErr - state.prevPitchErr) / dt;
      state.prevRollErr = rollErr;
      state.prevPitchErr = pitchErr;

      // Đầu ra PID (mượt, ổn định)
      const rollCmd = clamp(
        mpuSign *
          (cfg.pidRollPitch.kp * rollErr +
            cfg.pidRollPitch.ki * state.rollInt +
            cfg.pidRollPitch.kd * dRoll -
            cfg.pidRollPitch.kd * state.rollRate * 0.65),
        -0.45,
        0.45
      );
      const pitchCmd = clamp(
        mpuSign *
          (cfg.pidRollPitch.kp * pitchErr +
            cfg.pidRollPitch.ki * state.pitchInt +
            cfg.pidRollPitch.kd * dPitch -
            cfg.pidRollPitch.kd * state.pitchRate * 0.65),
        -0.45,
        0.45
      );
      const yawErr = targetYawRate - state.yawRate;
      const yawCmd = clamp(cfg.pidYaw.kp * yawErr * 0.14, -0.35, 0.35);

      const rMix = rollCmd * mixerActive;
      const pMix = pitchCmd * mixerActive;
      const yMix = yawCmd * mixerActive;

      // Trộn Quad X theo bảng docs/02-so-lieu-drone.md mục 2
      targetM1 = clamp(gaNorm + rMix - pMix + yMix, 0, 1);
      targetM2 = clamp(gaNorm + rMix + pMix - yMix, 0, 1);
      targetM3 = clamp(gaNorm - rMix - pMix - yMix, 0, 1);
      targetM4 = clamp(gaNorm - rMix + pMix + yMix, 0, 1);

      // Lỗi đổi chỗ 2 động cơ (tráo M1 ↔ M2)
      if (f.swappedMotors) {
        const tmp = targetM1;
        targetM1 = targetM2;
        targetM2 = tmp;
        if (gaNorm > 0.35 && !state.faultTriggered) {
          state.faultTriggered = {
            key: 'swappedMotors',
            step: 6,
            title: 'Hai động cơ bị đổi chỗ!',
            reason: 'Dây tín hiệu chân G giữa động cơ 1 (chân 27) và động cơ 2 (chân 25) bị tráo nên drone lật khi nhấc lên.',
          };
        }
      }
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
    // Lỗi gắn nhầm cánh A/B hoặc đảo dây động cơ M4 -> đẩy gió lên trời (lật ngay về góc M4)
    const m4Inverted = Boolean(f.wrongProp || f.reversedMotorWire);
    const f4 = (m4Inverted ? -1 : 1) * state.motors.m4 * maxThrustPerMotorN;
    const totalThrustN = Math.max(0, f1 + f2 + f3 + f4);

    if (m4Inverted && state.armed && state.motors.m4 > 0.3 && !state.faultTriggered) {
      state.faultTriggered = {
        key: f.wrongProp ? 'wrongProp' : 'reversedMotorWire',
        step: f.wrongProp ? 10 : 4,
        title: f.wrongProp ? 'Cánh A/B bị lắp nhầm chiều!' : 'Động cơ quay ngược chiều!',
        reason: f.wrongProp
          ? 'Cánh lắp nhầm đẩy gió lên trời làm drone lật ngay về góc trước trái.'
          : 'Hai dây động cơ bị đảo chiều quay làm mất lực nâng góc trước trái và lật.',
      };
    }

    // Kiểm tra quá khối lượng 80 g (chỉ áp dụng với bộ động cơ 8520 chuẩn 140 g hoặc khi bật lỗi overWeight)
    const overWeight = Boolean(f.overWeight) || state.massG > (4 * maxThrustPerMotorG * 0.575 + 0.1);
    if (f.overWeight && state.armed && channels.ga > 1580 && !state.faultTriggered) {
      state.faultTriggered = {
        key: 'overWeight',
        step: 9,
        title: 'Drone quá nặng (> 80 g)!',
        reason: `Khối lượng hiện tại ${state.massG.toFixed(1).replace('.', ',')} g vượt ngưỡng 80 g nên ga tối đa không nhấc lên được.`,
      };
    }

    // Mô-men từ lực đẩy 4 động cơ (thể hiện đúng trộn Quad X)
    // Lỗi pin lệch về bên phải -> tạo mô-men nghiêng phải liên tục làm drone trôi về phía pin
    const batteryCgTorque = f.offCenterBattery && state.armed ? -0.0038 : 0;
    if (f.offCenterBattery && state.altitudeM > 0.1 && !state.faultTriggered) {
      state.faultTriggered = {
        key: 'offCenterBattery',
        step: 9,
        title: 'Pin buộc lệch khỏi trọng tâm!',
        reason: 'Trọng tâm lệch về bên phải khiến drone luôn trôi về phía đặt pin.',
      };
    }
    if (f.rotatedMpu && state.armed && state.altitudeM > 0.08 && !state.faultTriggered) {
      state.faultTriggered = {
        key: 'rotatedMpu',
        step: 7,
        title: 'Cảm biến MPU6050 xoay sai hướng!',
        reason: 'Mũi tên cảm biến không trùng đầu drone nên càng nghiêng bộ cân bằng càng sửa ngược làm lật.',
      };
    }

    const rollTorque = (f1 + f2 - f3 - f4) * 0.0389 + batteryCgTorque;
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

    // Vector lực đẩy hướng lên của thân drone theo đúng ma trận R_y(yaw) * R_x(pitch) * R_z(roll) * [0, 1, 0]^T
    // (đảm bảo vector đơn vị: lx^2 + ly^2 + lz^2 === 1)
    const cr = Math.cos(state.roll);
    const sr = Math.sin(state.roll);
    const cp = Math.cos(state.pitch);
    const sp = Math.sin(state.pitch);
    const cy = Math.cos(state.yaw);
    const sy = Math.sin(state.yaw);

    const lx = -sr;
    const ly = cr * cp;
    const lz = cr * sp;

    const wx = lx * cy + lz * sy;
    const wy = ly;
    const wz = -lx * sy + lz * cy;

    let effectiveThrustN = totalThrustN;
    if (overWeight) {
      effectiveThrustN = Math.min(totalThrustN, state.massKg * cfg.gravity * 0.95);
    } else if (state.y < cfg.groundEffectHeightM && totalThrustN > 0) {
      // Hiệu ứng đệm khí mặt đất (Ground Effect) nhẹ
      const geFactor =
        1 + cfg.groundEffectGain * (1 - state.y / cfg.groundEffectHeightM);
      effectiveThrustN *= geFactor;
    }

    const drag = mode === 'competition' ? cfg.competitionLinearDrag : cfg.linearDrag;
    const ax = (wx * effectiveThrustN) / state.massKg - drag * state.vx;
    const ay = (wy * effectiveThrustN) / state.massKg - cfg.gravity - cfg.verticalDrag * state.vy;
    const az = (wz * effectiveThrustN) / state.massKg - drag * state.vz;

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

  function update(channels, signalLost, frameDt, options = {}) {
    const mode = options.mode === 'competition' ? 'competition' : 'manual';
    const isKeyboard = Boolean(options.isKeyboard);
    state.justLanded = false;
    const clampedFrameDt = Math.min(frameDt, 0.05);
    accumulator += clampedFrameDt;
    const step = cfg.fixedDt;
    while (accumulator >= step) {
      stepFixed(channels, signalLost, step, mode, isKeyboard);
      accumulator -= step;
    }
    return state;
  }

  function setFaults(nextFaults = {}) {
    state.faults = { ...nextFaults };
  }

  return {
    state,
    maxThrustTotalN,
    setFaults,
    reset,
    update,
  };
}
