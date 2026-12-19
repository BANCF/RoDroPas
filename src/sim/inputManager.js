/**
 * Quản lý đầu vào hợp nhất 5 kênh giống tay cầm thật (02-so-lieu-drone.md mục 4):
 * ngang (0), doc (1), ga (2), xoay (3), khoa (4)
 * Hỗ trợ:
 * 1. Bàn phím: W/S ga, A/D xoay, phím mũi tên tiến/lùi/trái/phải, Space khóa, R đặt lại, C camera, Esc tạm dừng.
 * 2. Tay cầm game (PS, Xbox) qua Gamepad API, có cấu hình chọn trục, đảo chiều, vùng chết.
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

  function resetKeyboardThrottle() {
    keyboardGa = CONTROLLER.gaMin;
    keyboardKhoa = CONTROLLER.min;
    lastGamepadSwitch = CONTROLLER.min;
    channels.ngang = CONTROLLER.mid;
    channels.doc = CONTROLLER.mid;
    channels.ga = CONTROLLER.gaMin;
    channels.xoay = CONTROLLER.mid;
    channels.khoa = CONTROLLER.min;
  }

  function update(dt) {
    const gp = getActiveGamepad();
    let gpActive = false;

    if (gp) {
      gamepadName = gp.id;
      rawAxes = Array.from(gp.axes);
      rawButtons = gp.buttons.map((b) => Boolean(b && b.pressed));
      const gpCfg = getGamepadConfig();
      const dz = gpCfg.deadzone ?? 0.08;

      // Đọc 4 trục đã cấu hình
      const readAxis = (key) => {
        const aCfg = gpCfg.axes[key];
        const raw = rawAxes[aCfg.index] ?? 0;
        const val = applyDeadzone(aCfg.invert ? -raw : raw, dz);
        return val;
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
        gpGaRaw > 0.02;

      if (anyGpMove || gpActive) {
        source = 'gamepad';
      } else if (anyKeyboardMove) {
        source = 'keyboard';
      }

      if (source === 'gamepad') {
        channels.ngang = Math.round(clamp(CONTROLLER.mid + gpNgang * 500, 1000, 2000));
        channels.doc = Math.round(clamp(CONTROLLER.mid + gpDoc * 500, 1000, 2000));
        // Ga: 0 hoặc kéo xuống là 1000, đẩy lên mới tăng (tối đa GA_MAX_BEGINNER = 1800)
        const gaPos = clamp((gpGaRaw + 1) / 2, 0, 1);
        channels.ga = Math.round(
          clamp(1000 + gaPos * (CONTROLLER.gaMaxBeginner - 1000), 1000, CONTROLLER.gaMaxBeginner)
        );
        channels.xoay = Math.round(clamp(CONTROLLER.mid + gpXoay * 500, 1000, 2000));
        channels.khoa = lastGamepadSwitch;
      }
    } else {
      gamepadName = '';
      rawAxes = [];
      rawButtons = [];
      prevGpArmPressed = false;
      source = 'keyboard';
    }

    if (source === 'keyboard') {
      // W/S tăng giảm ga mượt; giới hạn 1800 khi mới tập
      const gaRate = 580; // đơn vị/giây
      if (keys.has('KeyW')) {
        keyboardGa = clamp(keyboardGa + gaRate * dt, CONTROLLER.gaMin, CONTROLLER.gaMaxBeginner);
      } else if (keys.has('KeyS')) {
        keyboardGa = clamp(keyboardGa - gaRate * 1.3 * dt, CONTROLLER.gaMin, CONTROLLER.gaMaxBeginner);
      }

      const yawTarget =
        (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      const rollTarget =
        (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      const pitchTarget =
        (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);

      channels.ga = Math.round(keyboardGa);
      channels.xoay = Math.round(CONTROLLER.mid + yawTarget * 450);
      channels.ngang = Math.round(CONTROLLER.mid + rollTarget * 450);
      channels.doc = Math.round(CONTROLLER.mid + pitchTarget * 450);
      channels.khoa = keyboardKhoa;
    }

    return {
      channels,
      source,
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
