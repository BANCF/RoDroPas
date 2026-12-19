/**
 * Hộp thoại chỉnh tay cầm chơi game (PS, Xbox) qua Gamepad API.
 * Hiển thị trực tiếp 5 kênh (1000–2000), trục thô, chọn trục, đảo chiều, vùng chết.
 */
import { getGamepadConfig, updateGamepadConfig, resetGamepadConfig } from '../state/progress.js';

export function createGamepadModal({ onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const card = document.createElement('div');
  card.className = 'modal-card';
  backdrop.appendChild(card);

  const axisLabels = [
    { key: 'ngang', label: 'Ngang' },
    { key: 'doc', label: 'Dọc' },
    { key: 'ga', label: 'Ga' },
    { key: 'xoay', label: 'Xoay' },
  ];

  function renderContent() {
    const cfg = getGamepadConfig();
    const axisOptions = [0, 1, 2, 3, 4, 5]
      .map((i) => `<option value="${i}">Trục ${i}</option>`)
      .join('');
    const btnOptions = Array.from({ length: 12 }, (_, i) => i)
      .map((i) => `<option value="${i}">Nút ${i}</option>`)
      .join('');

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <h2>Chỉnh tay cầm chơi game</h2>
        <button type="button" class="btn g sm" id="gp-close">Đóng</button>
      </div>
      <p id="gp-status">Đang chờ tín hiệu tay cầm PS / Xbox...</p>

      <div class="label-cap" style="margin-bottom:6px;">5 kênh điều khiển (1000–2000)</div>
      <div id="gp-channels">
        ${['ngang', 'doc', 'ga', 'xoay', 'khoa']
          .map(
            (k) => `
          <div class="chan-bar-row">
            <span>${k === 'ngang' ? 'Ngang' : k === 'doc' ? 'Dọc' : k === 'ga' ? 'Ga' : k === 'xoay' ? 'Xoay' : 'Khóa'}</span>
            <div class="chan-track"><i id="gp-bar-${k}" style="width:50%"></i></div>
            <span id="gp-val-${k}" style="text-align:right;font-variant-numeric:tabular-nums;">1500</span>
          </div>`
          )
          .join('')}
      </div>

      <div class="label-cap" style="margin-top:14px;">Chọn trục &amp; đảo chiều</div>
      <div class="gp-grid">
        ${axisLabels
          .map(
            (a) => `
          <b>${a.label}</b>
          <select data-axis="${a.key}">${axisOptions}</select>
          <label style="display:flex;align-items:center;gap:6px;white-space:nowrap;">
            <input type="checkbox" data-invert="${a.key}" ${cfg.axes[a.key].invert ? 'checked' : ''} />
            Đảo chiều
          </label>`
          )
          .join('')}
        <b>Nút Khóa</b>
        <select id="gp-arm-btn">${btnOptions}</select>
        <span style="font-size:12px;color:var(--mute);">Bấm để gạt</span>
      </div>

      <div style="margin:12px 0;">
        <label style="font-size:13px;font-weight:600;display:flex;justify-content:space-between;">
          <span>Vùng chết giữa cần</span>
          <span id="gp-dz-val">${Math.round((cfg.deadzone ?? 0.08) * 100)}%</span>
        </label>
        <input type="range" id="gp-deadzone" min="0" max="0.25" step="0.01" value="${cfg.deadzone ?? 0.08}" style="width:100%;" />
      </div>

      <div style="font-size:12px;color:var(--mute);background:#f5f7f9;padding:8px 10px;border-radius:8px;" id="gp-raw">
        Trục thô: chưa kết nối tay cầm.
      </div>

      <div style="display:flex;justify-content:space-between;margin-top:16px;gap:8px;">
        <button type="button" class="btn g" id="gp-reset">Về mặc định</button>
        <button type="button" class="btn o" id="gp-done">Xong</button>
      </div>
    `;

    axisLabels.forEach((a) => {
      const sel = card.querySelector(`select[data-axis="${a.key}"]`);
      sel.value = String(cfg.axes[a.key].index);
      sel.addEventListener('change', () => {
        const cur = getGamepadConfig();
        updateGamepadConfig({
          axes: { [a.key]: { ...cur.axes[a.key], index: Number(sel.value) } },
        });
      });

      const chk = card.querySelector(`input[data-invert="${a.key}"]`);
      chk.addEventListener('change', () => {
        const cur = getGamepadConfig();
        updateGamepadConfig({
          axes: { [a.key]: { ...cur.axes[a.key], invert: chk.checked } },
        });
      });
    });

    const armSel = card.querySelector('#gp-arm-btn');
    armSel.value = String(cfg.armButtonIndex ?? 4);
    armSel.addEventListener('change', () => {
      updateGamepadConfig({ armButtonIndex: Number(armSel.value) });
    });

    const dzInput = card.querySelector('#gp-deadzone');
    dzInput.addEventListener('input', () => {
      const val = Number(dzInput.value);
      card.querySelector('#gp-dz-val').textContent = `${Math.round(val * 100)}%`;
      updateGamepadConfig({ deadzone: val });
    });

    card.querySelector('#gp-reset').addEventListener('click', () => {
      resetGamepadConfig();
      renderContent();
    });
    card.querySelector('#gp-close').addEventListener('click', onClose);
    card.querySelector('#gp-done').addEventListener('click', onClose);
  }

  renderContent();

  function updateLive(inputSnapshot) {
    const status = card.querySelector('#gp-status');
    if (status) {
      status.textContent = inputSnapshot.gamepadConnected
        ? `Đã kết nối: ${inputSnapshot.gamepadName}`
        : 'Chưa thấy tay cầm. Cắm tay cầm PS/Xbox rồi nhấn một nút bất kỳ trên tay cầm (hoặc dùng bàn phím).';
    }
    for (const k of ['ngang', 'doc', 'ga', 'xoay', 'khoa']) {
      const v = inputSnapshot.channels[k];
      const bar = card.querySelector(`#gp-bar-${k}`);
      const valEl = card.querySelector(`#gp-val-${k}`);
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, (v - 1000) / 10))}%`;
      if (valEl) valEl.textContent = String(Math.round(v));
    }
    const rawEl = card.querySelector('#gp-raw');
    if (rawEl) {
      rawEl.textContent = inputSnapshot.rawAxes.length
        ? `Trục thô: ${inputSnapshot.rawAxes.map((v, i) => `[${i}] ${v.toFixed(2)}`).join(' · ')}`
        : 'Trục thô: chưa kết nối tay cầm.';
    }
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) onClose();
  });

  return { el: backdrop, updateLive };
}
