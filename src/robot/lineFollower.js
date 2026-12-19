/**
 * Thư viện 5 khối dò line (theo docs/06-robot-do-line.md mục 3):
 * 1. Khởi tạo dò line (tốc độ, công suất trái %, công suất phải %)
 * 2. Hiệu chuẩn đen trắng (hộp thoại 2 bước)
 * 3. Dò line đến giao lộ (5 loại: ngã ba/tư, nhánh trái, nhánh phải, nhánh trái bỏ qua ngã ba, nhánh phải bỏ qua ngã ba) + thời gian đi qua (ms)
 * 4. Dò line theo thời gian (ms)
 * 5. Rẽ trái/phải đến khi kênh 2/3/4 gặp vạch đen
 */
import { ROBOT_CONFIG } from '../config/robot.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function applyLineFollowStep(sim) {
  const s = sim.state.sensors; // [S1, S2, S3, S4, S5]
  const baseSpeed = Math.max(5, Math.min(100, sim.state.lineSpeed || 40));
  const leftScale = sim.state.leftScale ?? 1;
  const rightScale = sim.state.rightScale ?? 1;

  // Bám vạch bằng sai lệch có trọng số của 3 kênh giữa (kênh 2: -1, kênh 3: 0, kênh 4: +1)
  const wLeft = Math.max(0, s[1] - 350);
  const wMid = Math.max(0, s[2] - 350);
  const wRight = Math.max(0, s[3] - 350);
  const sum = wLeft + wMid + wRight;

  let err = 0;
  if (sum > 250) {
    err = (wRight - wLeft) / sum;
  }

  const turn = clamp(err * ROBOT_CONFIG.lineFollowKp, -ROBOT_CONFIG.lineFollowMaxTurn, ROBOT_CONFIG.lineFollowMaxTurn);
  const rawLeft = baseSpeed + turn;
  const rawRight = baseSpeed - turn;
  sim.setMotors(rawLeft * leftScale, rawRight * rightScale);
}

export function createLineFollowerOps() {
  function init(sim, speed = 40, leftPct = 100, rightPct = 100) {
    sim.state.lineSpeed = clamp(Number(speed) || 40, 0, 100);
    sim.state.leftScale = clamp(Number(leftPct) || 100, 0, 100) / 100;
    sim.state.rightScale = clamp(Number(rightPct) || 100, 0, 100) / 100;
  }

  async function followForTime(sim, ms, waitStep, isStopped) {
    let elapsed = 0;
    while (elapsed < ms && !isStopped()) {
      applyLineFollowStep(sim);
      if (!(await waitStep())) return;
      elapsed += 10;
    }
    sim.setMotors(0, 0);
  }

  async function followUntilJunction(sim, type, passMs, waitStep, isStopped) {
    const thr = sim.getThreshold();
    const lowThr = thr * 0.65;
    let elapsedMs = 0;
    let bothCount = 0;
    let leftCount = 0;
    let rightCount = 0;
    // Dùng cho chế độ bỏ qua ngã ba/ngã tư: khi thấy 1 bên đen, chờ cửa sổ ngắn xác nhận bên kia không đen
    let pendingSide = null; // 'left' | 'right' | null
    let pendingMs = 0;
    let sawOtherSide = false;
    let ignoreUntilMs = 80; // bỏ qua nhiễu lúc mới bắt đầu
    let detected = false;
    const maxGuardMs = 25000;

    while (!isStopped() && elapsedMs < maxGuardMs) {
      const s = sim.state.sensors;
      const s1Black = s[0] >= thr;
      const s5Black = s[4] >= thr;
      const s1Clear = s[0] < lowThr;
      const s5Clear = s[4] < lowThr;

      applyLineFollowStep(sim);

      if (elapsedMs >= ignoreUntilMs) {
        if (type === 'nga_ba_tu') {
          bothCount = s1Black && s5Black ? bothCount + 1 : 0;
          if (bothCount >= 2) {
            detected = true;
            break;
          }
        } else if (type === 'nhanh_trai') {
          leftCount = s1Black ? leftCount + 1 : 0;
          if (leftCount >= 2) {
            detected = true;
            break;
          }
        } else if (type === 'nhanh_phai') {
          rightCount = s5Black ? rightCount + 1 : 0;
          if (rightCount >= 2) {
            detected = true;
            break;
          }
        } else if (type === 'nhanh_trai_bo_qua_nga_ba') {
          if (pendingSide === 'left') {
            pendingMs += 10;
            if (!s5Clear) sawOtherSide = true;
            if (pendingMs >= ROBOT_CONFIG.defaultJunctionCheckWindowMs) {
              if (!sawOtherSide) {
                detected = true;
                break;
              }
              // Đã thấy cả 2 bên -> là ngã ba/ngã tư -> bỏ qua đoạn giao lộ này
              pendingSide = null;
              sawOtherSide = false;
              ignoreUntilMs = elapsedMs + 220;
            }
          } else if (s1Black && s5Black) {
            ignoreUntilMs = elapsedMs + 220;
          } else if (s1Black) {
            leftCount += 1;
            if (leftCount >= 2) {
              pendingSide = 'left';
              pendingMs = 0;
              sawOtherSide = !s5Clear;
              leftCount = 0;
            }
          } else {
            leftCount = 0;
          }
        } else if (type === 'nhanh_phai_bo_qua_nga_ba') {
          if (pendingSide === 'right') {
            pendingMs += 10;
            if (!s1Clear) sawOtherSide = true;
            if (pendingMs >= ROBOT_CONFIG.defaultJunctionCheckWindowMs) {
              if (!sawOtherSide) {
                detected = true;
                break;
              }
              pendingSide = null;
              sawOtherSide = false;
              ignoreUntilMs = elapsedMs + 220;
            }
          } else if (s1Black && s5Black) {
            ignoreUntilMs = elapsedMs + 220;
          } else if (s5Black) {
            rightCount += 1;
            if (rightCount >= 2) {
              pendingSide = 'right';
              pendingMs = 0;
              sawOtherSide = !s1Clear;
              rightCount = 0;
            }
          } else {
            rightCount = 0;
          }
        }
      }

      if (!(await waitStep())) return false;
      elapsedMs += 10;
    }

    // Sau khi gặp giao lộ: chạy thẳng thêm đúng thời gian đi qua (ms)
    if (detected && passMs > 0) {
      const spd = Math.max(5, Math.min(100, sim.state.lineSpeed || 40));
      const ls = sim.state.leftScale ?? 1;
      const rs = sim.state.rightScale ?? 1;
      sim.setMotors(spd * ls, spd * rs);
      let rem = passMs;
      while (rem > 0 && !isStopped()) {
        if (!(await waitStep())) return false;
        rem -= 10;
      }
    }

    sim.setMotors(0, 0);
    return detected;
  }

  async function turnUntilChannel(sim, dir, speed, channel, waitStep, isStopped) {
    const chIdx = Math.max(1, Math.min(3, Number(channel) - 1)); // kênh 2/3/4 -> index 1/2/3
    const spd = Math.max(10, Math.min(100, Math.abs(Number(speed) || 30)));
    const sign = dir === 'trai' ? -1 : 1; // trái: L âm, R dương (omega < 0 trong hệ ảnh); phải: ngược lại
    const thr = sim.getThreshold();

    sim.setMotors(spd * sign, -spd * sign);
    const startHeading = sim.state.headingRad;
    let passedOldLine = false;
    let elapsedMs = 0;
    const minAngleRad = (28 * Math.PI) / 180; // đảm bảo rời khỏi vạch cũ trước khi bắt vạch mới

    while (!isStopped() && elapsedMs < 8000) {
      const turned = Math.abs(sim.state.headingRad - startHeading);
      const val = sim.state.sensors[chIdx];
      if (turned >= minAngleRad && val < thr * 0.75) {
        passedOldLine = true;
      }
      if (passedOldLine && turned >= (45 * Math.PI) / 180 && val >= thr) {
        break;
      }
      if (!(await waitStep())) return false;
      elapsedMs += 10;
    }

    sim.setMotors(0, 0);
    return true;
  }

  return {
    init,
    followForTime,
    followUntilJunction,
    turnUntilChannel,
  };
}
