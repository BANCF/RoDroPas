/**
 * Quản lý đầu vào hợp nhất 5 kênh giống tay cầm Mode 2 thật (02-so-lieu-drone.md mục 4):
 * ngang (0), doc (1), ga (2), xoay (3), khoa (4)
 *
 * Hỗ trợ 2 chế độ bay:
 * - 'competition' (Thi đấu · Mode 2 Giữ độ cao chuẩn Enjoy AI):
 *   cần trái ở giữa (1500) = giữ độ cao, đẩy lên = bay lên, kéo xuống = hạ cánh.
 * - 'manual' (Tự chế · ANGLE thuần đúng docs/02-so-lieu-drone.md và 04_TayCam.ino):
 *   ga 1000 = tắt, kéo lên = tăng ga tối đa 1800.
 */
import { CONTROLLER } from '../config/drone.js';
import { getGamepadConfig } from '../state/progress.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function applyDeadzone(val, deadzone) {
  if (Math.abs(val) < deadzone) return 0;
  const sign = Math.sign(val);
  return (sign * (Math.abs(val) - deadzone)) / (1 - deadzone);
}

function moveToward(cur, target, maxDelta) {
  if (Math.abs(target - cur) <= maxDelta) return target;
  return cur + Math.sign(target - cur) * maxDelta;
}

export function createInputManager({ onReset, onToggleCamera, onTogglePause, onToggleGuide } = {}) {
  const keys = new Set();
  const channels = {
    ngang: CONTROLLER.mid,
    doc: CONTROLLER.mid,
    ga: CONTROLLER.gaMin,
    xoay: CONTROLLER.mid,
    khoa: CONTROLLER.min,
  };

  let keyboardGa = CONTROLLER.gaMin;
  let keyboardKhoa = CONTROLLER.min;
  // Giá trị cần mượt cho bàn phím (-1..1) tránh giật bậc 0 -> ±450
  let kbRoll = 0;
  let kbPitch = 0;
  let kbYaw = 0;
  let kbClimb = 0;

  let source = 'keyboard'; // 'keyboard' | 'gamepad'
  let gamepadName = '';
  let rawAxes = [];
  let rawButtons = [];
  let prevGpArmPressed = false;
  let lastGamepadSwitch = CONTROLLER.min;

  function handleKeyDown(e) {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'Space') {
      keyboardKhoa = keyboardKhoa >= CONTROLLER.armThreshold ? CONTROLLER.min : CONTROLLER.max;
      source = 'keyboard';
      return;
    }
    if (code === 'KeyR') {
      if (onReset) onReset();
      return;
    }
    if (code === 'KeyC') {
      if (onToggleCamera) onToggleCamera();
      return;
    }
    if (code === 'Escape') {
      if (onTogglePause) onTogglePause();
      return;
    }
    if (code === 'KeyH') {
      if (onToggleGuide) onToggleGuide();
      return;
    }
    keys.add(code);
  }

  function handleKeyUp(e) {
    keys.delete(e.code);
  }

  function handleBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleBlur);

  function getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    const list = navigator.getGamepads();
    for (const gp of list) {
      if (gp && gp.connected) return gp;
    }
    return null;
  }

  function resetKeyboardThrottle(mode = 'competition') {
    keyboardGa = mode === 'competition' ? CONTROLLER.mid : CONTROLLER.gaMin;
    keyboardKhoa = CONTROLLER.min;
    lastGamepadSwitch = CONTROLLER.min;
    kbRoll = 0;
    kbPitch = 0;
    kbYaw = 0;
    kbClimb = 0;
    channels.ngang = CONTROLLER.mid;
    channels.doc = CONTROLLER.mid;
    channels.ga = keyboardGa;
    channels.xoay = CONTROLLER.mid;
    channels.khoa = CONTROLLER.min;
  }

  function update(dt, mode = 'competition') {
    const gp = getActiveGamepad();
    let gpActive = false;

    if (gp) {
      gamepadName = gp.id;
      rawAxes = Array.from(gp.axes);
      rawButtons = gp.buttons.map((b) => Boolean(b && b.pressed));
      const gpCfg = getGamepadConfig();
      const dz = gpCfg.deadzone ?? 0.08;

      const readAxis = (key) => {
        const aCfg = gpCfg.axes[key];
        const raw = rawAxes[aCfg.index] ?? 0;
        return applyDeadzone(aCfg.invert ? -raw : raw, dz);
      };

      const gpNgang = readAxis('ngang');
      const gpDoc = readAxis('doc');
      const gpGaRaw = readAxis('ga');
      const gpXoay = readAxis('xoay');

      const armBtnIdx = gpCfg.armButtonIndex ?? 4;
      const armPressed = Boolean(rawButtons[armBtnIdx]);
      if (armPressed && !prevGpArmPressed) {
        lastGamepadSwitch =
          lastGamepadSwitch >= CONTROLLER.armThreshold ? CONTROLLER.min : CONTROLLER.max;
        gpActive = true;
      }
      prevGpArmPressed = armPressed;

      const anyKeyboardMove =
        keys.has('KeyW') ||
        keys.has('KeyS') ||
        keys.has('KeyA') ||
        keys.has('KeyD') ||
        keys.has('ArrowUp') ||
        keys.has('ArrowDown') ||
        keys.has('ArrowLeft') ||
        keys.has('ArrowRight');

      const anyGpMove =
        Math.abs(gpNgang) > 0.02 ||
        Math.abs(gpDoc) > 0.02 ||
        Math.abs(gpXoay) > 0.02 ||
        Math.abs(gpGaRaw) > 0.02;

      if (anyGpMove || gpActive) {
        source = 'gamepad';
      } else if (anyKeyboardMove) {
        source = 'keyboard';
      }

      if (source === 'gamepad') {
        channels.ngang = Math.round(clamp(CONTROLLER.mid + gpNgang * 500, 1000, 2000));
        channels.doc = Math.round(clamp(CONTROLLER.mid + gpDoc * 500, 1000, 2000));
        channels.xoay = Math.round(clamp(CONTROLLER.mid + gpXoay * 500, 1000, 2000));
        channels.khoa = lastGamepadSwitch;

        if (mode === 'competition') {
          // Chuẩn Mode 2 giữ độ cao: giữa (0) = 1500, lên (+1) = 2000, xuống (-1) = 1000
          channels.ga = Math.round(clamp(CONTROLLER.mid + gpGaRaw * 500, 1000, 2000));
        } else {
          // Khớp 100% tai-nguyen/code-tay-cam/04_TayCam.ino:
          // buông tay hoặc kéo xuống (<= 0) là 1000, đẩy lên mới tăng (tối đa 1800)
          if (gpGaRaw <= 0) {
            channels.ga = CONTROLLER.gaMin;
          } else {
            channels.ga = Math.round(
              clamp(
                CONTROLLER.gaMin + gpGaRaw * (CONTROLLER.gaMaxBeginner - CONTROLLER.gaMin),
                CONTROLLER.gaMin,
                CONTROLLER.gaMaxBeginner
              )
            );
          }
        }
      }
    } else {
      gamepadName = '';
      rawAxes = [];
      rawButtons = [];
      prevGpArmPressed = false;
      source = 'keyboard';
    }

    if (source === 'keyboard') {
      // Làm mượt phím bấm (ramp ~0.12 s, hồi tâm ~0.08 s)
      const yawTarget = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      const rollTarget = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      const pitchTarget = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);

      kbRoll = moveToward(kbRoll, rollTarget, (rollTarget === 0 ? 12 : 8.5) * dt);
      kbPitch = moveToward(kbPitch, pitchTarget, (pitchTarget === 0 ? 12 : 8.5) * dt);
      kbYaw = moveToward(kbYaw, yawTarget, (yawTarget === 0 ? 12 : 8.5) * dt);

      if (mode === 'competition') {
        const climbTarget = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
        kbClimb = moveToward(kbClimb, climbTarget, (climbTarget === 0 ? 14 : 9) * dt);
        channels.ga = Math.round(CONTROLLER.mid + kbClimb * 420);
      } else {
        // Tự chế: W/S chỉnh ga 1000..1800, chậm hơn quanh vùng treo (1480..1620)
        const inHoverBand = keyboardGa >= 1480 && keyboardGa <= 1620;
        const rateUp = inHoverBand ? 200 : 380;
        const rateDown = inHoverBand ? 220 : 480;
        if (keys.has('KeyW')) {
          keyboardGa = clamp(keyboardGa + rateUp * dt, CONTROLLER.gaMin, CONTROLLER.gaMaxBeginner);
        } else if (keys.has('KeyS')) {
          keyboardGa = clamp(keyboardGa - rateDown * dt, CONTROLLER.gaMin, CONTROLLER.gaMaxBeginner);
        }
        channels.ga = Math.round(keyboardGa);
      }

      channels.xoay = Math.round(CONTROLLER.mid + kbYaw * 480);
      channels.ngang = Math.round(CONTROLLER.mid + kbRoll * 480);
      channels.doc = Math.round(CONTROLLER.mid + kbPitch * 480);
      channels.khoa = keyboardKhoa;
    }

    return {
      channels,
      source,
      isKeyboard: source === 'keyboard',
      gamepadConnected: Boolean(gp),
      gamepadName,
      rawAxes,
      rawButtons,
      signalLost: false,
    };
  }

  function destroy() {
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    window.removeEventListener('blur', handleBlur);
  }

  return {
    channels,
    update,
    resetKeyboardThrottle,
    destroy,
  };
}
