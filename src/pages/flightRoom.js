import { FLIGHT_PHYSICS, SAFETY_NOTICE } from '../config/drone.js';
import { getState, setLowGraphics, getBestStars, saveMissionStars, markFlightGuideSeen, setFlightMode, setActiveDroneSource } from '../state/progress.js';
import { getBuildState, getBuildMassG, setRequestedBuildStep } from '../state/droneBuild.js';
import { createDronePhysics } from '../sim/dronePhysics.js';
import { createInputManager } from '../sim/inputManager.js';
import { createMissionEngine, AVAILABLE_MISSIONS } from '../sim/missionEngine.js';
import { createFlightScene } from '../three/flightScene.js';
import { createFlightSceneFallback } from '../three/flightSceneFallback.js';
import { createGamepadModal } from '../ui/gamepadModal.js';
import { createFlightGuideModal } from '../ui/flightGuideModal.js';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function starsHtml(count) {
  let out = '';
  for (let i = 1; i <= 3; i += 1) {
    out += i <= count ? '★' : '<span class="off">★</span>';
  }
  return `<span class="stars">${out}</span>`;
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

    <!-- Góc trên trái: chọn bài & tiến độ -->
    <div class="hud hud-tl">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
        <span class="label-cap" id="mission-kicker">Bài 1/6</span>
        <a href="#/" class="btn g sm" style="padding:3px 8px;font-size:11.5px;">← Trang chủ</a>
      </div>
      <div class="mission-picker" id="mission-picker"></div>
      <div class="hud-title" id="mission-title">Cất và hạ cánh</div>
      <p class="hud-desc" id="mission-desc">Bay lên trên 0,5 m rồi hạ cánh nhẹ</p>
      <div id="mission-extra"></div>
      <div class="progress-row">
        <span>Thời gian <b id="mission-time">00:00</b></span>
        <span id="mission-best-stars">${starsHtml(0)}</span>
      </div>
      <div class="progress-row" style="margin-top:4px;font-size:11.5px;color:var(--mute);">
        <span id="cam-label">Camera: <b>Theo sau drone</b></span>
        <span id="fps-label" style="font-variant-numeric:tabular-nums;">-- FPS</span>
      </div>
    </div>

    <!-- Góc trên phải: Pin & nguồn điều khiển -->
    <div class="hud hud-tr">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span class="label-cap">Pin</span>
        <button type="button" class="btn g sm" id="btn-low-gfx" style="padding:3px 8px;font-size:11.5px;">Đồ họa nhẹ</button>
      </div>
      <div style="font-size:28px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums;" id="hud-battery">3:00</div>
      <div class="bat-bar"><i id="hud-bat-fill" style="width:100%;"></i></div>
      <div class="label-cap">Chế độ bay</div>
      <div style="display:flex;gap:4px;margin:4px 0 9px;background:#eceff2;padding:3px;border-radius:8px;">
        <button type="button" class="mission-chip" id="mode-comp" style="flex:1;border:none;font-size:11px;padding:4px 4px;">Thi đấu (Giữ cao)</button>
        <button type="button" class="mission-chip" id="mode-manual" style="flex:1;border:none;font-size:11px;padding:4px 4px;">Tự chế (ANGLE)</button>
      </div>
      <div class="label-cap">Điều khiển bằng</div>
      <div style="font-size:13.5px;font-weight:700;margin-top:2px;" id="hud-source">⌨ Bàn phím</div>
      <div style="font-size:12px;color:var(--gr);font-weight:600;margin:2px 0 8px;" id="hud-signal">● Đang nhận tín hiệu</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11px;background:#f3f5f8;border-radius:6px;padding:4px 7px;margin-bottom:7px;">
        <span id="hud-drone-src" style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Drone chuẩn Pascal</span>
        <button type="button" id="btn-std-drone" style="display:none;border:none;background:none;color:var(--bl);font-weight:700;font-size:11px;padding:0;cursor:pointer;">Dùng chuẩn</button>
      </div>
      <div id="hud-render-mode" style="display:none;font-size:11px;color:#8a5a00;background:#fff6e0;border-radius:6px;padding:4px 7px;margin-bottom:8px;" title="Để dùng WebGL 3D, vào Cài đặt Chrome/Edge -> Hệ thống -> Bật 'Dùng tăng tốc phần cứng' rồi khởi động lại trình duyệt.">Chế độ nhẹ (không WebGL)</div>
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

    <!-- Gợi ý thao tác trực tiếp theo từng bước -->
    <div class="live-tip" id="live-tip">Nhấn Space để mở khóa động cơ</div>

    <!-- Giữa dưới: 2 ô cần gạt kèm nhãn phím trực quan -->
    <div class="sticks-wrap">
      <div class="stk">
        <em class="t">W</em><em class="b">S</em><em class="l">A</em><em class="r">D</em>
        <i id="stk-left"></i>
        <span>Ga · Xoay</span>
      </div>
      <div class="stk">
        <em class="t">↑</em><em class="b">↓</em><em class="l">←</em><em class="r">→</em>
        <i id="stk-right"></i>
        <span>Tiến · Ngang</span>
      </div>
    </div>

    <!-- Góc dưới phải: phím tắt -->
    <div class="hud-br">
      <button type="button" class="keycap" id="key-h"><b>H</b>Hướng dẫn</button>
      <button type="button" class="keycap" id="key-space"><b>Space</b>Khóa</button>
      <button type="button" class="keycap" id="key-r"><b>R</b>Đặt lại</button>
      <button type="button" class="keycap" id="key-c"><b>C</b>Đổi camera</button>
      <button type="button" class="keycap" id="key-esc"><b>Esc</b>Tạm dừng</button>
    </div>
  `;
  container.appendChild(root);

  const canvasHost = root.querySelector('#flight-canvas-host');
  const appSt = getState();
  const droneSource = appSt.activeDroneSource || 'standard';
  let physicsOpts = {};
  let sourceLabel = 'Drone chuẩn Pascal';
  let activeFaults = {};

  if (droneSource === 'workshop') {
    const bs = getBuildState();
    physicsOpts = { massG: getBuildMassG() };
    activeFaults = { ...bs.faults };
    const fCount = Object.values(activeFaults).filter(Boolean).length;
    sourceLabel = fCount ? `Drone xưởng (${fCount} lỗi)` : 'Drone xưởng (chuẩn)';
  } else if (droneSource === 'custom-esp32' && appSt.selectedEsp32Config) {
    const cfg = appSt.selectedEsp32Config;
    physicsOpts = {
      massG: cfg.totalMassG,
      maxThrustPerMotorG: Math.max(20, cfg.thrustG / 4),
    };
    sourceLabel = `ESP32 tự phối (${cfg.totalMassG}g)`;
  }

  const physics = createDronePhysics(physicsOpts);
  physics.setFaults(activeFaults);
  const mission = createMissionEngine('bai-1');
  let sceneCtrl = null;

  try {
    sceneCtrl = createFlightScene(canvasHost, { lowGraphics: getState().lowGraphics });
  } catch {
    sceneCtrl = createFlightSceneFallback(canvasHost, { lowGraphics: getState().lowGraphics });
    const modeNote = root.querySelector('#hud-render-mode');
    if (modeNote) modeNote.style.display = 'block';
  }

  let paused = false;
  let gamepadModal = null;
  let guideModal = null;
  let pauseOverlay = null;
  let resultOverlay = null;
  let resultShownForRun = false;
  let lastFrameTime = performance.now();
  let totalTimeSec = 0;
  let rafId = 0;
  let fpsFrames = 0;
  let fpsAccum = 0;

  const pickerEl = root.querySelector('#mission-picker');
  const missionKicker = root.querySelector('#mission-kicker');
  const missionTitle = root.querySelector('#mission-title');
  const missionDesc = root.querySelector('#mission-desc');
  const missionExtra = root.querySelector('#mission-extra');
  const missionTime = root.querySelector('#mission-time');
  const missionBestStars = root.querySelector('#mission-best-stars');

  function renderMissionPicker() {
    const activeId = mission.state.id;
    pickerEl.innerHTML = AVAILABLE_MISSIONS.map((m) => {
      const disabled = m.ban && m.ban > 1;
      const isOn = m.id === activeId;
      return `<button type="button" class="mission-chip ${isOn ? 'on' : ''}" data-mission="${m.id}" ${
        disabled ? 'disabled title="Sắp mở ở Bản 3"' : ''
      }>${m.label}${disabled ? ' 🔒' : ''}</button>`;
    }).join('');

    pickerEl.querySelectorAll('button[data-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-mission');
        selectMission(id);
      });
    });
  }

  function refreshMissionHeader() {
    const ms = mission.state;
    const def = AVAILABLE_MISSIONS.find((m) => m.id === ms.id);
    if (!def) return;
    missionKicker.textContent = ms.id === 'free' ? 'Luyện tập tự do' : `Bài ${def.so}/6`;
    missionTitle.textContent = def.title;
    missionDesc.textContent = def.desc;
    missionBestStars.innerHTML = ms.id === 'free' ? '' : starsHtml(getBestStars(ms.id));
    renderMissionPicker();
  }

  function closeResultOverlay() {
    if (resultOverlay) {
      resultOverlay.remove();
      resultOverlay = null;
    }
  }

  function doReset() {
    closeResultOverlay();
    resultShownForRun = false;
    physics.reset();
    mission.reset();
    input.resetKeyboardThrottle(getState().flightMode);
    if (sceneCtrl) sceneCtrl.clearTrail();
  }

  function selectMission(id) {
    closeResultOverlay();
    resultShownForRun = false;
    mission.setMission(id);
    physics.reset();
    input.resetKeyboardThrottle(getState().flightMode);
    if (sceneCtrl) sceneCtrl.clearTrail();
    refreshMissionHeader();
  }

  function showResultOverlay(ms) {
    if (resultOverlay) return;
    const isWin = ms.completed;
    let isNewRecord = false;
    if (isWin && ms.id !== 'free') {
      const saved = saveMissionStars(ms.id, ms.stars);
      isNewRecord = saved.isNewRecord;
      missionBestStars.innerHTML = starsHtml(saved.best);
    }

    const nextMap = { 'bai-1': 'bai-2', 'bai-2': 'bai-3', 'bai-3': 'free' };
    const nextId = nextMap[ms.id];

    resultOverlay = document.createElement('div');
    resultOverlay.className = 'modal-backdrop';
    resultOverlay.innerHTML = `
      <div class="modal-card" style="max-width:440px;text-align:center;">
        <span class="badge ${isWin ? 'ok' : 'or'}">${isWin ? 'Hoàn thành' : 'Chưa đạt'}</span>
        <h2 style="margin-top:10px;">${isWin ? ms.summaryText : 'Thử lại nhé!'}</h2>
        ${
          isWin
            ? `<div class="result-stars">${starsHtml(ms.stars)}</div>${
                isNewRecord
                  ? '<div class="badge ok" style="margin-bottom:8px;">🎉 Kỷ lục mới!</div>'
                  : ''
              }`
            : ''
        }
        <p>${ms.detailText}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px;">
          <button type="button" class="btn g" id="res-retry">Bay lại (R)</button>
          ${
            isWin && nextId
              ? `<button type="button" class="btn o" id="res-next">${
                  nextId === 'free' ? 'Sang Bay tự do →' : 'Bài tiếp theo →'
                }</button>`
              : ''
          }
        </div>
      </div>
    `;
    resultOverlay.querySelector('#res-retry').addEventListener('click', doReset);
    const nextBtn = resultOverlay.querySelector('#res-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => selectMission(nextId));
    }
    root.appendChild(resultOverlay);
  }

  const btnLowGfx = root.querySelector('#btn-low-gfx');
  const updateLowGfxBtn = () => {
    const isLow = getState().lowGraphics;
    btnLowGfx.textContent = isLow ? '✓ Đồ họa nhẹ' : 'Đồ họa nhẹ';
    btnLowGfx.className = isLow ? 'btn o sm' : 'btn g sm';
    btnLowGfx.style.padding = '3px 8px';
    btnLowGfx.style.fontSize = '11.5px';
  };
  updateLowGfxBtn();

  function doToggleCamera() {
    if (!sceneCtrl) return;
    sceneCtrl.toggleCameraMode();
    root.querySelector('#cam-label').innerHTML = `Camera: <b>${sceneCtrl.getCameraModeLabel()}</b>`;
  }

  function closeGuideModal() {
    if (guideModal) {
      guideModal.el.remove();
      guideModal = null;
      markFlightGuideSeen();
    }
  }

  function openGuideModal() {
    if (guideModal) return;
    guideModal = createFlightGuideModal({
      onClose: closeGuideModal,
    });
    root.appendChild(guideModal.el);
  }

  function toggleGuideModal() {
    if (guideModal) closeGuideModal();
    else openGuideModal();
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
    if (guideModal) {
      closeGuideModal();
      return;
    }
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
          <button type="button" class="btn g" id="p-guide">Hướng dẫn điều khiển (H)</button>
          <button type="button" class="btn g" id="p-reset">Đặt lại drone (R)</button>
          <button type="button" class="btn g" id="p-gp">Chỉnh tay cầm game</button>
          <button type="button" class="btn g" id="p-low">${getState().lowGraphics ? 'Tắt Đồ họa nhẹ' : 'Bật Đồ họa nhẹ'}</button>
          <a href="#/" class="btn g">Về trang chủ</a>
        </div>
      </div>
    `;
    pauseOverlay.querySelector('#p-resume').addEventListener('click', closePauseOverlay);
    pauseOverlay.querySelector('#p-guide').addEventListener('click', () => {
      closePauseOverlay();
      openGuideModal();
    });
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
    onToggleGuide: toggleGuideModal,
  });

  const btnModeComp = root.querySelector('#mode-comp');
  const btnModeManual = root.querySelector('#mode-manual');
  const updateModeBtns = () => {
    const mode = getState().flightMode || 'competition';
    btnModeComp.className = mode === 'competition' ? 'mission-chip on' : 'mission-chip';
    btnModeManual.className = mode === 'manual' ? 'mission-chip on' : 'mission-chip';
  };
  updateModeBtns();
  const switchFlightMode = (nextMode) => {
    setFlightMode(nextMode);
    updateModeBtns();
    doReset();
  };
  btnModeComp.addEventListener('click', () => switchFlightMode('competition'));
  btnModeManual.addEventListener('click', () => switchFlightMode('manual'));

  btnLowGfx.addEventListener('click', () => {
    const next = !getState().lowGraphics;
    setLowGraphics(next);
    if (sceneCtrl) sceneCtrl.setLowGraphicsMode(next);
    updateLowGfxBtn();
  });
  root.querySelector('#btn-gp-modal').addEventListener('click', openGamepadModal);
  root.querySelector('#key-h').addEventListener('click', toggleGuideModal);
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
  const liveTip = root.querySelector('#live-tip');
  const alertStack = root.querySelector('#alert-stack');
  const fpsLabel = root.querySelector('#fps-label');

  const hudDroneSrc = root.querySelector('#hud-drone-src');
  const btnStdDrone = root.querySelector('#btn-std-drone');
  if (hudDroneSrc) hudDroneSrc.textContent = sourceLabel;
  if (btnStdDrone && droneSource !== 'standard') {
    btnStdDrone.style.display = 'inline';
    btnStdDrone.addEventListener('click', () => {
      setActiveDroneSource('standard');
      physics.setFaults({});
      hudDroneSrc.textContent = 'Drone chuẩn Pascal';
      btnStdDrone.style.display = 'none';
      const oldBox = root.querySelector('#fault-banner-box');
      if (oldBox) oldBox.remove();
      doReset();
    });
  }

  let faultShownKey = null;
  function showFaultBox(ft) {
    if (!ft || faultShownKey === ft.key) return;
    faultShownKey = ft.key;
    const old = root.querySelector('#fault-banner-box');
    if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'fault-banner-box';
    box.className = 'card';
    box.style.cssText = 'position:absolute;right:16px;top:365px;width:268px;padding:12px 14px;border-left:5px solid var(--rd);z-index:25;background:#fff;';
    box.innerHTML = `
      <b style="color:var(--rd);display:block;font-size:13px;margin-bottom:3px;">🔧 ${ft.title}</b>
      <p style="margin:0 0 8px;font-size:12px;color:#2c3843;">${ft.reason}</p>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn o sm" id="ft-fix" style="flex:1;font-size:12px;padding:6px 8px;">Quay lại Xưởng (B${ft.step})</button>
        <button type="button" class="btn g sm" id="ft-close" style="font-size:12px;padding:6px 8px;">Đóng</button>
      </div>
    `;
    box.querySelector('#ft-fix').addEventListener('click', () => {
      setRequestedBuildStep(ft.step);
      window.location.hash = '#/lap-rap';
    });
    box.querySelector('#ft-close').addEventListener('click', () => box.remove());
    root.appendChild(box);
  }

  refreshMissionHeader();
  if (!getState().seenFlightGuide) {
    openGuideModal();
  }

  function updateMissionProgressUI(ms) {
    missionTime.textContent = formatMMSS(ms.elapsedS);
    if (ms.id === 'bai-1') {
      missionExtra.innerHTML = `<div style="margin-top:8px;font-size:12.5px;display:flex;gap:8px;flex-wrap:wrap;">
        <span class="badge ${ms.b1ReachedAlt ? 'ok' : 'mute'}">${ms.b1ReachedAlt ? '✓' : '1.'} Đạt 0,5 m</span>
        <span class="badge ${ms.completed ? 'ok' : 'mute'}">${ms.completed ? '✓' : '2.'} Hạ cánh nhẹ</span>
      </div>`;
    } else if (ms.id === 'bai-2') {
      const pct = Math.min(100, (ms.b2HoldS / 10) * 100);
      missionExtra.innerHTML = `<div style="margin-top:8px;font-size:12.5px;">
        <div style="display:flex;justify-content:space-between;">
          <span>${ms.b2InsideZone ? '● Đang trong vòng' : '○ Ngoài vòng 1 m / độ cao 0,5–1,5 m'}</span>
          <b>${ms.b2HoldS.toFixed(1).replace('.', ',')} / 10 s</b>
        </div>
        <div class="bat-bar" style="margin:5px 0 2px;"><i style="width:${pct}%;background:${ms.b2InsideZone ? 'var(--gr)' : 'var(--or)'};"></i></div>
        <div style="font-size:11.5px;color:var(--mute);">Số lần ra khỏi vòng: <b>${ms.b2Exits}</b></div>
      </div>`;
    } else if (ms.id === 'bai-3') {
      const pills = [1, 2, 3, 4]
        .map((n) => {
          const cls = n < ms.b3NextCorner ? 'ok' : n === ms.b3NextCorner ? 'nx' : '';
          return `<i class="${cls}">${n}</i>`;
        })
        .join('');
      const hint =
        ms.b3NextCorner <= 4
          ? `Bay đến cọc <b>${ms.b3NextCorner}</b>`
          : 'Đủ 4 cọc! Hạ cánh nhẹ để hoàn thành';
      missionExtra.innerHTML = `<div class="cps">${pills}</div>
        <div style="font-size:12px;color:var(--mute);margin-top:5px;">${hint}</div>`;
    } else {
      missionExtra.innerHTML = '';
    }
  }

  function updateHud(st, inp, ms) {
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

    updateMissionProgressUI(ms);

    // Thanh gợi ý từng bước trực tiếp theo trạng thái bay & chế độ
    const curMode = getState().flightMode || 'competition';
    if (liveTip) {
      if (st.crashed) {
        liveTip.textContent = 'Nhấn R để đặt lại drone và thử lại';
      } else if (!st.armed) {
        if (curMode === 'competition') {
          liveTip.textContent =
            inp.channels.ga > 1525
              ? 'Buông phím W rồi nhấn Space để mở khóa'
              : 'Chế độ Thi đấu (Mode 2): Nhấn Space để mở khóa động cơ';
        } else {
          liveTip.textContent =
            inp.channels.ga > 1020
              ? 'Giữ S để hạ ga về 0 rồi nhấn Space mở khóa'
              : 'Chế độ Tự chế (ANGLE): Nhấn Space để mở khóa động cơ';
        }
      } else if (!st.isAirborne && st.altitudeM < 0.08) {
        liveTip.textContent =
          curMode === 'competition'
            ? 'Giữ W bay lên, buông W để giữ độ cao ổn định!'
            : 'Giữ W để tăng ga cất cánh (tự giữ ga bằng tay)!';
      } else if (ms.id === 'bai-1') {
        liveTip.textContent = ms.b1ReachedAlt
          ? 'Đã đạt 0,5 m! Giữ S nhẹ để hạ cánh từ từ (< 0,5 m/s)'
          : 'Tiếp tục giữ W lên trên vòng 0,5 m';
      } else if (ms.id === 'bai-2') {
        liveTip.textContent = ms.b2InsideZone
          ? 'Tuyệt vời! Nhấp nhẹ ↑↓←→ để giữ trong vòng xanh'
          : 'Dùng ↑↓←→ và W/S để đưa drone vào vòng 1 m (cao 0,5–1,5 m)';
      } else if (ms.id === 'bai-3') {
        liveTip.textContent =
          ms.b3NextCorner <= 4
            ? `Dùng ↑↓←→ bay tới cọc số ${ms.b3NextCorner} đang nhấp nháy`
            : 'Đủ 4 cọc rồi! Giữ S hạ cánh nhẹ để hoàn thành';
      } else {
        liveTip.textContent =
          curMode === 'competition'
            ? 'Buông W/S tự giữ độ cao · ↑↓←→ di chuyển · Vòng cam là đầu drone'
            : 'W/S: ga · A/D: xoay · ↑↓←→: di chuyển · Vòng cam là đầu drone';
      }
    }

    // Cảnh báo
    const alerts = [];
    if (st.crashed && !resultOverlay) {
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
    totalTimeSec += dt;

    fpsFrames += 1;
    fpsAccum += dt;
    if (fpsAccum >= 0.5) {
      fpsLabel.textContent = `${Math.round(fpsFrames / fpsAccum)} FPS`;
      fpsFrames = 0;
      fpsAccum = 0;
    }

    const mode = getState().flightMode || 'competition';
    const inp = input.update(dt, mode);
    if (gamepadModal) {
      gamepadModal.updateLive(inp);
    }

    if (!paused) {
      const st = physics.update(inp.channels, inp.signalLost, dt, {
        mode,
        isKeyboard: inp.isKeyboard,
      });
      if (st.faultTriggered) showFaultBox(st.faultTriggered);
      const ms = mission.update(st, dt);

      if ((ms.completed || ms.failed) && !resultShownForRun) {
        resultShownForRun = true;
        showResultOverlay(ms);
      }

      if (sceneCtrl) {
        sceneCtrl.updateMissionVisuals(ms, totalTimeSec);
        sceneCtrl.render(st, dt);
      }
      updateHud(st, inp, ms);
    }
  }

  rafId = requestAnimationFrame(loop);

  window.__DRONE_SIM__ = {
    getState: () => ({ ...physics.state }),
    getMission: () => ({ ...mission.state }),
    selectMission,
    reset: doReset,
  };

  return () => {
    cancelAnimationFrame(rafId);
    input.destroy();
    if (sceneCtrl) sceneCtrl.dispose();
    if (window.__DRONE_SIM__) delete window.__DRONE_SIM__;
  };
}
