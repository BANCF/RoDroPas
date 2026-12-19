import { FLIGHT_PHYSICS, SAFETY_NOTICE } from '../config/drone.js';
import { getState, setLowGraphics } from '../state/progress.js';
import { createDronePhysics } from '../sim/dronePhysics.js';
import { createInputManager } from '../sim/inputManager.js';
import { createFlightScene } from '../three/flightScene.js';
import { createGamepadModal } from '../ui/gamepadModal.js';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function mountFlightRoom(container) {
  // Thông báo cho màn hình nhỏ hơn 1024px
  const mobileWarn = document.createElement('div');
  mobileWarn.className = 'card desktop-only-warning';
  mobileWarn.innerHTML = `
    <span class="badge or">Màn hình nhỏ</span>
    <h2 style="margin:12px 0 8px;">Hãy dùng máy tính để lắp ráp và tập bay</h2>
    <p style="color:var(--mute);margin:0 0 18px;">Phòng bay cần màn hình từ 1024 px trở lên và bàn phím hoặc tay cầm chơi game.</p>
    <a href="#/" class="btn o">← Về trang chủ</a>
  `;
  container.appendChild(mobileWarn);

  const root = document.createElement('div');
  root.className = 'flight-root';
  root.innerHTML = `
    <div class="flight-canvas-host" id="flight-canvas-host"></div>
    <div class="safety-pill">${SAFETY_NOTICE}</div>

    <div class="alert-stack" id="alert-stack"></div>

    <!-- Góc trên trái -->
    <div class="hud hud-tl">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span class="label-cap">Phòng bay · D02</span>
        <a href="#/" class="btn g sm" style="padding:3px 8px;font-size:12px;">← Trang chủ</a>
      </div>
      <div class="hud-title">Bay tự do</div>
      <p class="hud-desc">Gạt <b>Space</b> để mở khóa khi ga ở 0. <b>W/S</b> ga, <b>A/D</b> xoay, <b>mũi tên</b> di chuyển.</p>
      <div class="progress-row">
        <span id="cam-label">Camera: <b>Theo sau drone</b></span>
        <span id="fps-label" style="color:var(--mute);font-variant-numeric:tabular-nums;">-- FPS</span>
      </div>
    </div>

    <!-- Góc trên phải -->
    <div class="hud hud-tr">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span class="label-cap">Pin</span>
        <button type="button" class="btn g sm" id="btn-low-gfx" style="padding:3px 8px;font-size:11.5px;">Đồ họa nhẹ</button>
      </div>
      <div style="font-size:28px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums;" id="hud-battery">3:00</div>
      <div class="bat-bar"><i id="hud-bat-fill" style="width:100%;"></i></div>
      <div class="label-cap">Điều khiển bằng</div>
      <div style="font-size:13.5px;font-weight:700;margin-top:2px;" id="hud-source">⌨ Bàn phím</div>
      <div style="font-size:12px;color:var(--gr);font-weight:600;margin:2px 0 8px;" id="hud-signal">● Đang nhận tín hiệu</div>
      <button type="button" class="btn g sm" id="btn-gp-modal" style="width:100%;">🎮 Chỉnh tay cầm game</button>
    </div>

    <!-- Góc dưới trái -->
    <div class="hud-bl">
      <div class="arm-pill locked" id="hud-arm-pill">● KHÓA</div>
      <div class="hud stat-hud">
        <div class="label-cap">Độ cao</div>
        <div class="stat-val" id="hud-alt">0,0 m</div>
      </div>
      <div class="hud stat-hud">
        <div class="label-cap">Tốc độ</div>
        <div class="stat-val" id="hud-spd">0,0 m/s</div>
      </div>
    </div>

    <!-- Giữa dưới: 2 ô cần gạt -->
    <div class="sticks-wrap">
      <div class="stk"><i id="stk-left"></i><span>Ga · Xoay</span></div>
      <div class="stk"><i id="stk-right"></i><span>Tiến · Ngang</span></div>
    </div>

    <!-- Góc dưới phải: phím tắt -->
    <div class="hud-br">
      <button type="button" class="keycap" id="key-space"><b>Space</b>Khóa</button>
      <button type="button" class="keycap" id="key-r"><b>R</b>Đặt lại</button>
      <button type="button" class="keycap" id="key-c"><b>C</b>Đổi camera</button>
      <button type="button" class="keycap" id="key-esc"><b>Esc</b>Tạm dừng</button>
    </div>
  `;
  container.appendChild(root);

  const canvasHost = root.querySelector('#flight-canvas-host');
  const physics = createDronePhysics();
  let sceneCtrl = null;

  try {
    sceneCtrl = createFlightScene(canvasHost, { lowGraphics: getState().lowGraphics });
  } catch (err) {
    canvasHost.innerHTML = `<div class="card" style="max-width:480px;margin:100px auto;padding:24px;text-align:center;">
      <h3 style="margin-top:0;">Không mở được đồ họa 3D (WebGL)</h3>
      <p style="color:var(--mute);">Hãy mở bằng Chrome hoặc Edge mới nhất trên máy tính.</p>
      <small style="color:var(--mute);">${err.message || ''}</small>
    </div>`;
  }

  let paused = false;
  let gamepadModal = null;
  let pauseOverlay = null;
  let lastFrameTime = performance.now();
  let rafId = 0;
  let fpsFrames = 0;
  let fpsAccum = 0;
  let lastFps = 0;

  const btnLowGfx = root.querySelector('#btn-low-gfx');
  const updateLowGfxBtn = () => {
    const isLow = getState().lowGraphics;
    btnLowGfx.textContent = isLow ? '✓ Đồ họa nhẹ' : 'Đồ họa nhẹ';
    btnLowGfx.className = isLow ? 'btn o sm' : 'btn g sm';
    btnLowGfx.style.padding = '3px 8px';
    btnLowGfx.style.fontSize = '11.5px';
  };
  updateLowGfxBtn();

  function doReset() {
    physics.reset();
    input.resetKeyboardThrottle();
    if (sceneCtrl) sceneCtrl.clearTrail();
  }

  function doToggleCamera() {
    if (!sceneCtrl) return;
    sceneCtrl.toggleCameraMode();
    root.querySelector('#cam-label').innerHTML = `Camera: <b>${sceneCtrl.getCameraModeLabel()}</b>`;
  }

  function openGamepadModal() {
    if (gamepadModal) return;
    gamepadModal = createGamepadModal({
      onClose: () => {
        if (gamepadModal) {
          gamepadModal.el.remove();
          gamepadModal = null;
        }
      },
    });
    root.appendChild(gamepadModal.el);
  }

  function closePauseOverlay() {
    paused = false;
    if (pauseOverlay) {
      pauseOverlay.remove();
      pauseOverlay = null;
    }
  }

  function togglePause() {
    if (gamepadModal) {
      gamepadModal.el.remove();
      gamepadModal = null;
      return;
    }
    if (paused) {
      closePauseOverlay();
      return;
    }
    paused = true;
    pauseOverlay = document.createElement('div');
    pauseOverlay.className = 'modal-backdrop';
    pauseOverlay.innerHTML = `
      <div class="modal-card" style="max-width:400px;text-align:center;">
        <h2>Tạm dừng</h2>
        <p>Chọn thao tác để tiếp tục tập bay.</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button type="button" class="btn o" id="p-resume">Tiếp tục bay</button>
          <button type="button" class="btn g" id="p-reset">Đặt lại drone (R)</button>
          <button type="button" class="btn g" id="p-gp">Chỉnh tay cầm game</button>
          <button type="button" class="btn g" id="p-low">${getState().lowGraphics ? 'Tắt Đồ họa nhẹ' : 'Bật Đồ họa nhẹ'}</button>
          <a href="#/" class="btn g">Về trang chủ</a>
        </div>
      </div>
    `;
    pauseOverlay.querySelector('#p-resume').addEventListener('click', closePauseOverlay);
    pauseOverlay.querySelector('#p-reset').addEventListener('click', () => {
      doReset();
      closePauseOverlay();
    });
    pauseOverlay.querySelector('#p-gp').addEventListener('click', () => {
      closePauseOverlay();
      openGamepadModal();
    });
    pauseOverlay.querySelector('#p-low').addEventListener('click', () => {
      const next = !getState().lowGraphics;
      setLowGraphics(next);
      if (sceneCtrl) sceneCtrl.setLowGraphicsMode(next);
      updateLowGfxBtn();
      pauseOverlay.querySelector('#p-low').textContent = next ? 'Tắt Đồ họa nhẹ' : 'Bật Đồ họa nhẹ';
    });
    root.appendChild(pauseOverlay);
  }

  const input = createInputManager({
    onReset: doReset,
    onToggleCamera: doToggleCamera,
    onTogglePause: togglePause,
  });

  btnLowGfx.addEventListener('click', () => {
    const next = !getState().lowGraphics;
    setLowGraphics(next);
    if (sceneCtrl) sceneCtrl.setLowGraphicsMode(next);
    updateLowGfxBtn();
  });
  root.querySelector('#btn-gp-modal').addEventListener('click', openGamepadModal);
  root.querySelector('#key-r').addEventListener('click', doReset);
  root.querySelector('#key-c').addEventListener('click', doToggleCamera);
  root.querySelector('#key-esc').addEventListener('click', togglePause);
  root.querySelector('#key-space').addEventListener('click', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
  });

  const hudBattery = root.querySelector('#hud-battery');
  const hudBatFill = root.querySelector('#hud-bat-fill');
  const hudSource = root.querySelector('#hud-source');
  const hudSignal = root.querySelector('#hud-signal');
  const hudArmPill = root.querySelector('#hud-arm-pill');
  const hudAlt = root.querySelector('#hud-alt');
  const hudSpd = root.querySelector('#hud-spd');
  const stkLeft = root.querySelector('#stk-left');
  const stkRight = root.querySelector('#stk-right');
  const alertStack = root.querySelector('#alert-stack');
  const fpsLabel = root.querySelector('#fps-label');

  function updateHud(st, inp) {
    // Pin
    hudBattery.textContent = formatClock(st.batteryRemainingS);
    const batPct = (st.batteryRemainingS / FLIGHT_PHYSICS.flightDurationS) * 100;
    hudBatFill.style.width = `${Math.max(0, Math.min(100, batPct))}%`;
    hudBatFill.style.background =
      batPct <= 15 ? 'var(--rd)' : batPct <= 35 ? '#d97706' : 'var(--gr)';

    // Nguồn điều khiển
    hudSource.textContent = inp.source === 'gamepad' ? '🎮 Tay cầm game' : '⌨ Bàn phím';
    hudSignal.textContent = inp.signalLost ? '● Mất sóng' : '● Đang nhận tín hiệu';
    hudSignal.style.color = inp.signalLost ? 'var(--rd)' : 'var(--gr)';

    // Trạng thái khóa
    if (st.armStatus === 'SIGNAL_LOST') {
      hudArmPill.className = 'arm-pill lost';
      hudArmPill.textContent = '● MẤT SÓNG';
    } else if (st.armStatus === 'ARMED') {
      hudArmPill.className = 'arm-pill armed';
      hudArmPill.textContent = '● ĐÃ MỞ KHÓA';
    } else {
      hudArmPill.className = 'arm-pill locked';
      hudArmPill.textContent = '● KHÓA';
    }

    hudAlt.textContent = `${st.altitudeM.toFixed(1).replace('.', ',')} m`;
    hudSpd.textContent = `${st.speedMs.toFixed(1).replace('.', ',')} m/s`;

    // 2 ô cần gạt trực quan
    const lx = ((inp.channels.xoay - 1000) / 1000) * 80 + 10;
    const ly = 90 - ((inp.channels.ga - 1000) / 1000) * 80;
    const rx = ((inp.channels.ngang - 1000) / 1000) * 80 + 10;
    const ry = 90 - ((inp.channels.doc - 1000) / 1000) * 80;
    stkLeft.style.left = `${lx}%`;
    stkLeft.style.top = `${ly}%`;
    stkRight.style.left = `${rx}%`;
    stkRight.style.top = `${ry}%`;

    // Cảnh báo
    const alerts = [];
    if (st.crashed) {
      alerts.push({ cls: '', text: `💥 ${st.crashReason || 'Drone đã rơi!'} Nhấn R để đặt lại.` });
    } else if (st.armWarning) {
      alerts.push({ cls: 'warn', text: st.armWarning });
    }
    if (st.overAltitude) {
      alerts.push({ cls: 'warn', text: 'Quá cao, hạ xuống!' });
    }
    if (st.batteryEmpty) {
      alerts.push({ cls: '', text: 'Hết 3 phút pin! Hãy hạ cánh ngay.' });
    }
    alertStack.innerHTML = alerts
      .map((a) => `<div class="flight-alert ${a.cls}">${a.text}</div>`)
      .join('');
  }

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    fpsFrames += 1;
    fpsAccum += dt;
    if (fpsAccum >= 0.5) {
      lastFps = Math.round(fpsFrames / fpsAccum);
      fpsLabel.textContent = `${lastFps} FPS`;
      fpsFrames = 0;
      fpsAccum = 0;
    }

    const inp = input.update(dt);
    if (gamepadModal) {
      gamepadModal.updateLive(inp);
    }

    if (!paused) {
      const st = physics.update(inp.channels, inp.signalLost, dt);
      if (sceneCtrl) sceneCtrl.render(st, dt);
      updateHud(st, inp);
    }
  }

  rafId = requestAnimationFrame(loop);

  // Mở sẵn debug handle chỉ đọc để kiểm thử tự động trong dev
  window.__DRONE_SIM__ = {
    getState: () => ({ ...physics.state }),
    getChannels: () => ({ ...input.channels }),
    reset: doReset,
  };

  return () => {
    cancelAnimationFrame(rafId);
    input.destroy();
    if (sceneCtrl) sceneCtrl.dispose();
    if (window.__DRONE_SIM__) delete window.__DRONE_SIM__;
  };
}
