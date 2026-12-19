/**
 * Trình thông dịch chạy các khối Blockly trên robot mô phỏng.
 * Bước thời gian mô phỏng cố định 10 ms; hỗ trợ tốc độ 0,5× / 1× / 2× và tô sáng khối đang chạy.
 */
import { ROBOT_CONFIG } from '../config/robot.js';

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch {
    // Bỏ qua nếu môi trường không hỗ trợ Web Audio
  }
}

export function createRobotInterpreter({
  sim,
  onHighlight,
  onFrame,
  onCalibrate,
  lineOps = null,
}) {
  let running = false;
  let stopRequested = false;
  let speedMult = 1;
  const vars = new Map();
  let audioBeep = playBeep;

  function setSpeed(mult) {
    speedMult = mult;
  }

  function getSpeed() {
    return speedMult;
  }

  function stop() {
    stopRequested = true;
    running = false;
    sim.setMotors(0, 0);
    if (onHighlight) onHighlight(null);
  }

  function isRunning() {
    return running;
  }

  function highlight(block) {
    if (onHighlight) onHighlight(block ? block.id : null);
  }

  async function waitSimStep(stepMs = 10) {
    if (stopRequested) return false;
    const dt = stepMs / 1000;
    sim.step(dt);
    if (onFrame) onFrame();
    const realMs = Math.max(1, stepMs / speedMult);
    await new Promise((resolve) => setTimeout(resolve, realMs));
    return !stopRequested;
  }

  function evalValue(block) {
    if (!block) return 0;
    const t = block.type;
    if (t === 'math_number') return Number(block.getFieldValue('NUM')) || 0;
    if (t === 'text') return String(block.getFieldValue('TEXT') ?? '');
    if (t === 'logic_boolean') return block.getFieldValue('BOOL') === 'TRUE';
    if (t === 'logic_negate') return !evalValue(block.getInputTargetBlock('BOOL'));
    if (t === 'logic_compare') {
      const a = evalValue(block.getInputTargetBlock('A'));
      const b = evalValue(block.getInputTargetBlock('B'));
      const op = block.getFieldValue('OP');
      if (op === 'EQ') return a == b;
      if (op === 'NEQ') return a != b;
      if (op === 'LT') return Number(a) < Number(b);
      if (op === 'LTE') return Number(a) <= Number(b);
      if (op === 'GT') return Number(a) > Number(b);
      if (op === 'GTE') return Number(a) >= Number(b);
      return false;
    }
    if (t === 'logic_operation') {
      const a = Boolean(evalValue(block.getInputTargetBlock('A')));
      const b = Boolean(evalValue(block.getInputTargetBlock('B')));
      return block.getFieldValue('OP') === 'AND' ? a && b : a || b;
    }
    if (t === 'math_arithmetic') {
      const a = Number(evalValue(block.getInputTargetBlock('A'))) || 0;
      const b = Number(evalValue(block.getInputTargetBlock('B'))) || 0;
      const op = block.getFieldValue('OP');
      if (op === 'ADD') return a + b;
      if (op === 'MINUS') return a - b;
      if (op === 'MULTIPLY') return a * b;
      if (op === 'DIVIDE') return b === 0 ? 0 : a / b;
      if (op === 'POWER') return Math.pow(a, b);
      return 0;
    }
    if (t === 'variables_get') {
      const name = block.getField('VAR')?.getText() || '';
      return vars.has(name) ? vars.get(name) : 0;
    }
    if (t === 'rb_gray_value') {
      const idx = Math.max(0, Math.min(4, Number(block.getFieldValue('CHANNEL')) - 1));
      return sim.state.sensors[idx] ?? 0;
    }
    if (t === 'rb_gray_is_black') {
      const idx = Math.max(0, Math.min(4, Number(block.getFieldValue('CHANNEL')) - 1));
      return (sim.state.sensors[idx] ?? 0) >= sim.getThreshold();
    }
    if (t === 'rb_ultrasonic_mm') return sim.state.ultrasonicMm;
    if (t === 'rb_elapsed_s') return Number(sim.state.elapsedS.toFixed(2));
    return 0;
  }

  function inputNum(block, name, fallback = 0) {
    const target = block.getInputTargetBlock(name);
    if (!target) return fallback;
    const v = Number(evalValue(target));
    return Number.isFinite(v) ? v : fallback;
  }

  function inputAny(block, name, fallback = '') {
    const target = block.getInputTargetBlock(name);
    if (!target) return fallback;
    return evalValue(target);
  }

  async function execStack(firstBlock) {
    let cur = firstBlock;
    while (cur && !stopRequested) {
      await execBlock(cur);
      cur = cur.getNextBlock();
    }
  }

  async function execBlock(block) {
    if (!block || stopRequested) return;
    highlight(block);
    const t = block.type;

    if (t === 'rb_on_start') return;

    if (t === 'rb_wait_button') {
      sim.state.buttonPressed = false;
      while (!stopRequested && !sim.state.buttonPressed) {
        if (!(await waitSimStep(20))) return;
      }
      sim.state.buttonPressed = false;
      return;
    }

    if (t === 'rb_wait_ms') {
      let rem = Math.max(0, inputNum(block, 'MS', 0));
      while (rem > 0 && !stopRequested) {
        const dt = Math.min(10, rem);
        if (!(await waitSimStep(dt))) return;
        rem -= dt;
      }
      return;
    }

    if (t === 'rb_stop_motors') {
      sim.setMotors(0, 0);
      await waitSimStep(10);
      return;
    }

    if (t === 'rb_set_motor') {
      const port = block.getFieldValue('PORT');
      const pwr = inputNum(block, 'POWER', 0);
      if (port === 'A') sim.setMotors(pwr, sim.state.rightPower);
      else sim.setMotors(sim.state.leftPower, pwr);
      await waitSimStep(10);
      return;
    }

    if (t === 'rb_move_time') {
      const lp = inputNum(block, 'LEFT', 0);
      const rp = inputNum(block, 'RIGHT', 0);
      let rem = Math.max(0, inputNum(block, 'MS', 0));
      sim.setMotors(lp, rp);
      while (rem > 0 && !stopRequested) {
        const dt = Math.min(10, rem);
        if (!(await waitSimStep(dt))) return;
        rem -= dt;
      }
      sim.setMotors(0, 0);
      return;
    }

    if (t === 'rb_move_distance') {
      const pwr = inputNum(block, 'POWER', 50);
      const targetDist = Math.abs(inputNum(block, 'DIST', 0));
      let traveled = 0;
      let px = sim.state.xMm;
      let py = sim.state.yMm;
      sim.setMotors(pwr, pwr);
      while (traveled < targetDist && !stopRequested) {
        if (!(await waitSimStep(10))) return;
        traveled += Math.hypot(sim.state.xMm - px, sim.state.yMm - py);
        px = sim.state.xMm;
        py = sim.state.yMm;
      }
      sim.setMotors(0, 0);
      return;
    }

    if (t === 'rb_move_until_sensor') {
      const pwr = inputNum(block, 'POWER', 40);
      const ch = Math.max(0, Math.min(4, Number(block.getFieldValue('CHANNEL')) - 1));
      const wantBlack = block.getFieldValue('COLOR') === 'black';
      sim.setMotors(pwr, pwr);
      let guardMs = 0;
      while (!stopRequested && guardMs < 20000) {
        const isBlack = sim.state.sensors[ch] >= sim.getThreshold();
        if (isBlack === wantBlack) break;
        if (!(await waitSimStep(10))) return;
        guardMs += 10;
      }
      sim.setMotors(0, 0);
      return;
    }

    // Các khối dò line (nối đầy đủ ở D14)
    if (t === 'rb_line_init') {
      const speed = inputNum(block, 'SPEED', 40);
      const leftPct = inputNum(block, 'LEFT', 100);
      const rightPct = inputNum(block, 'RIGHT', 100);
      if (lineOps?.init) lineOps.init(sim, speed, leftPct, rightPct);
      else {
        sim.state.lineSpeed = speed;
        sim.state.leftScale = leftPct / 100;
        sim.state.rightScale = rightPct / 100;
      }
      await waitSimStep(10);
      return;
    }

    if (t === 'rb_line_calibrate') {
      sim.setMotors(0, 0);
      if (onCalibrate) {
        await onCalibrate();
      } else {
        sim.lcdPrint('Chưa gắn hộp hiệu chuẩn');
      }
      return;
    }

    if (t === 'rb_line_for_time') {
      const ms = Math.max(0, inputNum(block, 'MS', 1000));
      if (lineOps?.followForTime) {
        await lineOps.followForTime(sim, ms, () => waitSimStep(10), () => stopRequested);
      } else {
        sim.lcdPrint(`Dò line ${ms} ms (D14)`);
        await waitSimStep(10);
      }
      return;
    }

    if (t === 'rb_line_until_junction') {
      const type = block.getFieldValue('TYPE');
      const passMs = Math.max(0, inputNum(block, 'PASS_MS', 200));
      if (lineOps?.followUntilJunction) {
        await lineOps.followUntilJunction(sim, type, passMs, () => waitSimStep(10), () => stopRequested);
      } else {
        sim.lcdPrint(`Đến ${type} (D14)`);
        await waitSimStep(10);
      }
      return;
    }

    if (t === 'rb_line_turn') {
      const dir = block.getFieldValue('DIR');
      const speed = Math.abs(inputNum(block, 'SPEED', 30));
      const channel = Number(block.getFieldValue('CHANNEL'));
      if (lineOps?.turnUntilChannel) {
        await lineOps.turnUntilChannel(sim, dir, speed, channel, () => waitSimStep(10), () => stopRequested);
      } else {
        sim.lcdPrint(`Rẽ ${dir} kênh ${channel} (D14)`);
        await waitSimStep(10);
      }
      return;
    }

    // Điều khiển
    if (t === 'rb_repeat_n') {
      const times = Math.max(0, Math.round(inputNum(block, 'TIMES', 0)));
      const body = block.getInputTargetBlock('DO');
      for (let i = 0; i < times && !stopRequested; i += 1) {
        await execStack(body);
      }
      return;
    }

    if (t === 'rb_repeat_forever') {
      const body = block.getInputTargetBlock('DO');
      while (!stopRequested) {
        await execStack(body);
        if (!(await waitSimStep(10))) return;
      }
      return;
    }

    if (t === 'rb_repeat_until') {
      const body = block.getInputTargetBlock('DO');
      while (!stopRequested && !evalValue(block.getInputTargetBlock('COND'))) {
        await execStack(body);
        if (!(await waitSimStep(10))) return;
      }
      return;
    }

    if (t === 'rb_if') {
      if (evalValue(block.getInputTargetBlock('COND'))) {
        await execStack(block.getInputTargetBlock('DO'));
      }
      return;
    }

    if (t === 'rb_if_else') {
      if (evalValue(block.getInputTargetBlock('COND'))) {
        await execStack(block.getInputTargetBlock('DO'));
      } else {
        await execStack(block.getInputTargetBlock('ELSE'));
      }
      return;
    }

    // Biến
    if (t === 'variables_set') {
      const name = block.getField('VAR')?.getText() || '';
      vars.set(name, inputAny(block, 'VALUE', 0));
      return;
    }
    if (t === 'math_change') {
      const name = block.getField('VAR')?.getText() || '';
      const cur = Number(vars.get(name)) || 0;
      vars.set(name, cur + inputNum(block, 'DELTA', 1));
      return;
    }

    // Hiển thị
    if (t === 'rb_lcd_print') {
      sim.lcdPrint(inputAny(block, 'TEXT', ''));
      if (onFrame) onFrame();
      await waitSimStep(10);
      return;
    }
    if (t === 'rb_lcd_clear') {
      sim.lcdClear();
      if (onFrame) onFrame();
      await waitSimStep(10);
      return;
    }
    if (t === 'rb_beep') {
      audioBeep();
      await waitSimStep(10);
    }
  }

  async function run(workspace) {
    if (running) return;
    running = true;
    stopRequested = false;
    vars.clear();
    sim.lcdClear();
    try {
      const startBlocks = workspace.getBlocksByType('rb_on_start', true);
      if (startBlocks.length === 0) {
        sim.lcdPrint('Thiếu khối Chạy!');
        if (onFrame) onFrame();
        return;
      }
      await execStack(startBlocks[0]);
    } finally {
      sim.setMotors(0, 0);
      running = false;
      if (onHighlight) onHighlight(null);
      if (onFrame) onFrame();
    }
  }

  return {
    run,
    stop,
    isRunning,
    setSpeed,
    getSpeed,
    setAudioBeep: (fn) => {
      audioBeep = fn;
    },
    _threshold: ROBOT_CONFIG.blackThreshold,
  };
}
