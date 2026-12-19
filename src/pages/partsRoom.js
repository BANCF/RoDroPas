import linhKienData from '../data/linh-kien.json';
import esp32ModelsData from '../data/mau-drone-esp32.json';
import { createPartsViewer } from '../three/partsViewer.js';
import {
  isPartPassed,
  markPartPassed,
  setSelectedEsp32Config,
  setActiveDroneSource,
  getState,
} from '../state/progress.js';

export function mountPartsRoom(container) {
  const parts = linhKienData.linhKien;
  let activeTab = 'parts'; // 'parts' | 'esp32'
  let selectedPartId = 'esp32';
  let questionIdx = 0;
  let answeredCorrect = {}; // { [partId]: { [qIdx]: true/false } }
  let selectedModelId = esp32ModelsData.mauDrone[0].id;
  let viewer = null;

  // Cấu hình bộ phối ghép module ESP32
  const savedCfg = getState().selectedEsp32Config;
  const builder = savedCfg
    ? structuredClone(savedCfg)
    : {
        boMach: 'esp32-devkit',
        dongCo: 'brushed-8520',
        camBien: ['mpu6050'],
        pinNguon: 'lipo-1s-850',
        song: 'esp-now',
      };

  const root = document.createElement('main');
  root.className = 'parts-page';
  container.appendChild(root);

  function disposeViewer() {
    if (viewer) {
      viewer.dispose();
      viewer = null;
    }
  }

  function renderTabsHeader() {
    const doneCount = parts.filter((p) => isPartPassed(p.id)).length;
    return `
      <div class="parts-subbar">
        <div class="parts-subtabs">
          <button type="button" class="${activeTab === 'parts' ? 'on' : ''}" id="tab-p-parts">
            1. 8 linh kiện mini drone (${doneCount}/8)
          </button>
          <button type="button" class="${activeTab === 'esp32' ? 'on' : ''}" id="tab-p-esp32">
            2. Các loại Drone ESP32 &amp; Phối ghép module (6 mẫu)
          </button>
        </div>
        ${
          doneCount >= parts.length
            ? `<a href="#/lap-rap" class="btn o sm">Sang Xưởng lắp ráp →</a>`
            : `<span style="font-size:12.5px;color:var(--mute);">Hoàn thành 8/8 linh kiện để mở Xưởng lắp ráp</span>`
        }
      </div>
    `;
  }

  function renderPartsTab() {
    const part = parts.find((p) => p.id === selectedPartId) || parts[0];
    const doneCount = parts.filter((p) => isPartPassed(p.id)).length;
    const pct = Math.round((doneCount / parts.length) * 100);
    const pState = answeredCorrect[part.id] || {};
    const q = part.cauHoi[questionIdx] || part.cauHoi[0];
    const qDone = pState[questionIdx] === true;
    const partPassed = isPartPassed(part.id);

    root.innerHTML = `
      ${renderTabsHeader()}
      <div class="parts-body">
        <aside class="card parts-list">
          <div class="label-cap">Linh kiện</div>
          <div class="prog-bar"><i style="width:${pct}%"></i></div>
          <div style="font-size:12.5px;color:var(--mute);margin:-4px 0 8px;">Đã xong ${doneCount}/${parts.length}</div>
          ${parts
            .map((p) => {
              const ok = isPartPassed(p.id);
              const on = p.id === part.id;
              return `
                <button type="button" class="part-item ${on ? 'on' : ''}" data-part="${p.id}">
                  <span class="pdot ${ok ? 'ok' : on ? 'cur' : ''}">${ok ? '✓' : ''}</span>
                  <span>${p.ten}</span>
                </button>
              `;
            })
            .join('')}
        </aside>

        <section class="card parts-view">
          <div class="parts-3d-host" id="parts-3d-host"></div>
          <div class="parts-tool">
            <button type="button" id="pv-full">Toàn bộ</button>
            <button type="button" class="on" id="pv-explode">Tách rời</button>
            <button type="button" class="on" id="pv-rotate">Tự xoay</button>
          </div>
          <div class="parts-hint">Kéo để xoay · Cuộn để phóng to · Bấm vào linh kiện để xem</div>
        </section>

        <aside class="card parts-side">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="badge">${part.nhom}</span>
            ${partPassed ? '<span class="badge ok">✓ Đã xong</span>' : ''}
          </div>
          <h2 style="margin:0;font-size:24px;">${part.ten}</h2>
          <p style="margin:0;color:#2c3843;">${part.vaiTro}</p>
          <dl class="kv">
            <dt>Thông số</dt><dd>${part.thongSo}</dd>
            <dt>Nối vào</dt><dd>${part.noiVao}</dd>
          </dl>
          <div class="parts-note">${part.luuY}</div>

          <div class="parts-q">
            <div class="label-cap">Câu ${questionIdx + 1}/${part.cauHoi.length}</div>
            <b style="font-size:14.5px;">${q.hoi}</b>
            <div id="q-options" style="display:flex;flex-direction:column;gap:7px;">
              ${q.luaChon
                .map((opt, idx) => {
                  const isRightShown = qDone && idx === q.dapAn;
                  return `<button type="button" class="q-opt ${isRightShown ? 'ok' : ''}" data-opt="${idx}">
                    <span>${opt}</span>
                    ${isRightShown ? '<span>✓ Đúng</span>' : ''}
                  </button>`;
                })
                .join('')}
            </div>
            <div id="q-feedback" style="font-size:12.5px;min-height:18px;"></div>
          </div>

          <div style="margin-top:auto;display:flex;justify-content:space-between;gap:8px;">
            <button type="button" class="btn g sm" id="q-switch">${questionIdx === 0 ? 'Câu 2 →' : '← Câu 1'}</button>
            <button type="button" class="btn o sm" id="q-next">
              ${
                questionIdx === 0
                  ? 'Câu tiếp →'
                  : 'Linh kiện tiếp →'
              }
            </button>
          </div>
        </aside>
      </div>
    `;

    bindTabButtons();

    const host = root.querySelector('#parts-3d-host');
    viewer = createPartsViewer(host, {
      onSelectPart: (id) => {
        if (parts.some((p) => p.id === id)) {
          selectedPartId = id;
          questionIdx = 0;
          disposeViewer();
          renderPartsTab();
        }
      },
    });
    viewer.setSelected(part.id);

    const btnFull = root.querySelector('#pv-full');
    const btnExplode = root.querySelector('#pv-explode');
    const btnRotate = root.querySelector('#pv-rotate');
    let isRotate = true;

    btnFull.addEventListener('click', () => {
      viewer.setExplode(false);
      btnFull.classList.add('on');
      btnExplode.classList.remove('on');
    });
    btnExplode.addEventListener('click', () => {
      viewer.setExplode(true);
      btnExplode.classList.add('on');
      btnFull.classList.remove('on');
    });
    btnRotate.addEventListener('click', () => {
      isRotate = !isRotate;
      viewer.setAutoRotate(isRotate);
      btnRotate.classList.toggle('on', isRotate);
    });

    root.querySelectorAll('[data-part]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedPartId = btn.getAttribute('data-part');
        questionIdx = 0;
        disposeViewer();
        renderPartsTab();
      });
    });

    const feedback = root.querySelector('#q-feedback');
    root.querySelectorAll('[data-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = Number(btn.getAttribute('data-opt'));
        if (chosen === q.dapAn) {
          if (!answeredCorrect[part.id]) answeredCorrect[part.id] = {};
          answeredCorrect[part.id][questionIdx] = true;
          const allRight = part.cauHoi.every((_, i) => answeredCorrect[part.id][i] === true);
          if (allRight) {
            markPartPassed(part.id, parts.length);
          }
          disposeViewer();
          renderPartsTab();
        } else {
          btn.classList.add('wrong');
          feedback.innerHTML = `<span style="color:var(--rd);font-weight:600;">Chưa đúng, em đọc lại thẻ thông tin ở trên nhé!</span>`;
        }
      });
    });

    root.querySelector('#q-switch').addEventListener('click', () => {
      questionIdx = questionIdx === 0 ? 1 : 0;
      disposeViewer();
      renderPartsTab();
    });

    root.querySelector('#q-next').addEventListener('click', () => {
      if (questionIdx === 0) {
        questionIdx = 1;
      } else {
        const curIdx = parts.findIndex((p) => p.id === part.id);
        const nextPart = parts[(curIdx + 1) % parts.length];
        selectedPartId = nextPart.id;
        questionIdx = 0;
      }
      disposeViewer();
      renderPartsTab();
    });
  }

  function calcBuilderStats() {
    const mods = esp32ModelsData.modules;
    const bo = mods.boMach.find((x) => x.id === builder.boMach) || mods.boMach[0];
    const dc = mods.dongCo.find((x) => x.id === builder.dongCo) || mods.dongCo[0];
    const pin = mods.pinNguon.find((x) => x.id === builder.pinNguon) || mods.pinNguon[0];
    const song = mods.songDieuKhien.find((x) => x.id === builder.song) || mods.songDieuKhien[0];
    const sensList = mods.camBien.filter((x) => builder.camBien.includes(x.id));

    const sensorMass = sensList.reduce((s, x) => s + x.khoiLuongG, 0);
    const totalMassG = Number((bo.khoiLuongG + dc.khoiLuongG + dc.khungDayG + pin.khoiLuongG + song.khoiLuongG + sensorMass).toFixed(1));
    const thrustG = dc.lucDayG;
    const twr = thrustG / Math.max(1, totalMassG);

    const warnings = [];
    if (pin.cell !== dc.cell) {
      warnings.push(`⚠️ Lệch điện áp pin (${pin.cell}S) và hệ động cơ (${dc.cell}S)! Hãy chọn cùng số cell.`);
    }
    if (twr < 1.5) {
      warnings.push(`⚠️ Tỉ lệ lực đẩy/khối lượng quá thấp (${twr.toFixed(2).replace('.', ',')}× < 1,5×): drone khó nhấc lên hoặc rất ì!`);
    }
    if (builder.camBien.includes('gps-m10') && !builder.camBien.includes('qmc5883')) {
      warnings.push('⚠️ Có GPS nhưng thiếu La bàn (QMC5883): drone không biết hướng Bắc để tự quay về.');
    }
    if (!builder.camBien.includes('mpu6050') && !builder.camBien.includes('icm42688')) {
      warnings.push('⚠️ Thiếu cảm biến nghiêng (IMU: MPU6050 hoặc ICM-42688P): drone KHÔNG thể tự cân bằng!');
    }
    if (builder.camBien.includes('ov2640') && builder.boMach !== 'esp32-s3-cam') {
      warnings.push('⚠️ Muốn gắn camera OV2640 tiện nhất, hãy chọn bo ESP32-S3-CAM.');
    }

    const features = sensList.map((s) => s.tinhNang);
    return { bo, dc, pin, song, sensList, totalMassG, thrustG, twr, warnings, features };
  }

  function renderEsp32Tab() {
    disposeViewer();
    const models = esp32ModelsData.mauDrone;
    const activeModel = models.find((m) => m.id === selectedModelId) || models[0];
    const mods = esp32ModelsData.modules;
    const stats = calcBuilderStats();

    root.innerHTML = `
      ${renderTabsHeader()}
      <div class="esp32-page-body">
        <section class="card" style="padding:18px 20px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <div>
              <span class="badge or">Tổng hợp khoa học · 6 kiến trúc thực tế</span>
              <h2 style="margin:6px 0 2px;font-size:21px;">Các loại drone có thể lắp với các module ESP32</h2>
              <p style="margin:0;color:var(--mute);font-size:13.5px;">Chọn từng mẫu để xem sơ đồ nối chân, ưu/nhược điểm và nạp nhanh vào bộ phối ghép bên dưới.</p>
            </div>
          </div>

          <div class="model-cards-grid">
            ${models
              .map((m) => {
                const twr = (m.lucDayG / m.khoiLuongG).toFixed(1).replace('.', ',');
                return `
                  <button type="button" class="model-card ${m.id === activeModel.id ? 'on' : ''}" data-model="${m.id}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <span class="badge ${m.doKho === 'Cơ bản' ? 'ok' : m.doKho === 'Trung bình' ? 'or' : ''}">${m.doKho}</span>
                      <span style="font-size:11.5px;color:var(--mute);font-weight:700;">TWR ${twr}×</span>
                    </div>
                    <b>${m.ten}</b>
                    <small>${m.chip}</small>
                    <small style="color:var(--ink);">${m.khoiLuongG} g · nâng ${m.lucDayG} g · ~${m.thoiGianBayPhut} phút</small>
                  </button>
                `;
              })
              .join('')}
          </div>

          <div class="model-detail">
            <div>
              <h3 style="margin:0 0 6px;font-size:18px;">${activeModel.ten}</h3>
              <dl class="kv" style="margin-bottom:10px;">
                <dt>Bo mạch</dt><dd>${activeModel.chip}</dd>
                <dt>Động cơ</dt><dd>${activeModel.dongCo}</dd>
                <dt>Cảm biến</dt><dd>${activeModel.camBien}</dd>
                <dt>Pin &amp; nguồn</dt><dd>${activeModel.pin}</dd>
                <dt>Sóng</dt><dd>${activeModel.song}</dd>
                <dt>Phần mềm</dt><dd>${activeModel.firmware}</dd>
              </dl>
              <div style="font-size:13px;margin-bottom:6px;"><b>Ưu điểm:</b> ${activeModel.tinhNang.join(' · ')}</div>
              <div style="font-size:13px;margin-bottom:8px;color:var(--mute);"><b>Hạn chế:</b> ${activeModel.nhuocDiem}</div>
              <div class="parts-note" style="font-size:12.5px;"><b>An toàn:</b> ${activeModel.anToan}</div>
            </div>

            <div>
              <div class="label-cap" style="margin-bottom:6px;">Bảng nối chân khoa học</div>
              <table class="pin-table">
                <thead><tr><th>Bộ phận</th><th>Chân nối</th><th>Chuẩn</th></tr></thead>
                <tbody>
                  ${activeModel.noiChan
                    .map((p) => `<tr><td>${p.boPhan}</td><td>${p.chan}</td><td><span class="badge mute">${p.giaoTiep}</span></td></tr>`)
                    .join('')}
                </tbody>
              </table>
              <button type="button" class="btn o sm" id="btn-load-to-builder" style="margin-top:10px;">
                Nạp mẫu này vào Bộ phối ghép bên dưới ↓
              </button>
            </div>
          </div>
        </section>

        <section class="card" style="padding:18px 20px;">
          <span class="badge">Thực hành thiết kế · Tự chọn module</span>
          <h2 style="margin:6px 0 4px;font-size:20px;">Bộ phối ghép Module Drone ESP32</h2>
          <p style="margin:0 0 14px;color:var(--mute);font-size:13.5px;">
            Tự chọn từng module để kiểm tra độ tương thích điện áp, khối lượng, tỉ lệ lực đẩy/nặng (TWR &ge; 1,8× bay đẹp) rồi lưu mang sang Phòng bay thử!
          </p>

          <div class="builder-grid">
            <div class="builder-controls">
              <label><b>1. Bo điều khiển ESP32</b>
                <select id="b-boMach">
                  ${mods.boMach.map((x) => `<option value="${x.id}" ${builder.boMach === x.id ? 'selected' : ''}>${x.ten} (${x.khoiLuongG} g) — ${x.ghiChu}</option>`).join('')}
                </select>
              </label>
              <label><b>2. Hệ động cơ &amp; khung dây</b>
                <select id="b-dongCo">
                  ${mods.dongCo.map((x) => `<option value="${x.id}" ${builder.dongCo === x.id ? 'selected' : ''}>${x.ten} (${x.cell}S · nâng ${x.lucDayG} g)</option>`).join('')}
                </select>
              </label>
              <label><b>3. Pin &amp; mạch nguồn 5 V</b>
                <select id="b-pin">
                  ${mods.pinNguon.map((x) => `<option value="${x.id}" ${builder.pinNguon === x.id ? 'selected' : ''}>${x.ten} (${x.khoiLuongG} g)</option>`).join('')}
                </select>
              </label>
              <label><b>4. Sóng điều khiển</b>
                <select id="b-song">
                  ${mods.songDieuKhien.map((x) => `<option value="${x.id}" ${builder.song === x.id ? 'selected' : ''}>${x.ten} — ${x.ghiChu}</option>`).join('')}
                </select>
              </label>
              <div>
                <b style="display:block;font-size:13px;margin-bottom:6px;">5. Cảm biến mở rộng (tích chọn)</b>
                <div class="sensor-checks">
                  ${mods.camBien
                    .map(
                      (c) => `
                    <label class="sensor-chk">
                      <input type="checkbox" data-cb="${c.id}" ${builder.camBien.includes(c.id) ? 'checked' : ''} />
                      <span><b>${c.ten}</b> <small>(${c.bus} · ${c.khoiLuongG} g) — ${c.tinhNang}</small></span>
                    </label>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </div>

            <div class="builder-summary">
              <div class="label-cap">Phân tích kỹ thuật</div>
              <div class="b-kpis">
                <div><span>Khối lượng</span><b>${String(stats.totalMassG).replace('.', ',')} g</b></div>
                <div><span>Lực nâng tối đa</span><b>${stats.thrustG} g</b></div>
                <div><span>Tỉ lệ đẩy / nặng</span><b style="color:${stats.twr >= 1.8 ? 'var(--gr)' : stats.twr >= 1.5 ? '#b7791f' : 'var(--rd)'};">${stats.twr.toFixed(2).replace('.', ',')}×</b></div>
              </div>

              <div class="b-status">
                ${
                  stats.warnings.length
                    ? stats.warnings.map((w) => `<div class="b-warn">${w}</div>`).join('')
                    : `<div class="b-ok">✓ Cấu hình tương thích tốt! Sẵn sàng lắp ráp và bay thử.</div>`
                }
              </div>

              <div style="font-size:13px;margin:10px 0;">
                <b>Tính năng bay đạt được:</b><br/>
                ${stats.features.length ? stats.features.map((f) => `<span class="badge ok" style="margin:3px 4px 0 0;">${f}</span>`).join('') : '<span style="color:var(--mute);">Chưa có cảm biến nào.</span>'}
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                <button type="button" class="btn o" id="b-save-fly">✈ Lưu cấu hình để bay thử</button>
                <a href="#/phong-bay" class="btn g">Sang Phòng bay</a>
              </div>
              <div id="b-saved-msg" style="font-size:12.5px;color:var(--gr);font-weight:700;margin-top:6px;"></div>
            </div>
          </div>
        </section>
      </div>
    `;

    bindTabButtons();

    root.querySelectorAll('[data-model]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedModelId = btn.getAttribute('data-model');
        renderEsp32Tab();
      });
    });

    root.querySelector('#btn-load-to-builder').addEventListener('click', () => {
      Object.assign(builder, structuredClone(activeModel.cauHinhPhuHop));
      renderEsp32Tab();
    });

    root.querySelector('#b-boMach').addEventListener('change', (e) => {
      builder.boMach = e.target.value;
      renderEsp32Tab();
    });
    root.querySelector('#b-dongCo').addEventListener('change', (e) => {
      builder.dongCo = e.target.value;
      renderEsp32Tab();
    });
    root.querySelector('#b-pin').addEventListener('change', (e) => {
      builder.pinNguon = e.target.value;
      renderEsp32Tab();
    });
    root.querySelector('#b-song').addEventListener('change', (e) => {
      builder.song = e.target.value;
      renderEsp32Tab();
    });
    root.querySelectorAll('[data-cb]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const id = chk.getAttribute('data-cb');
        if (chk.checked && !builder.camBien.includes(id)) builder.camBien.push(id);
        else if (!chk.checked) builder.camBien = builder.camBien.filter((x) => x !== id);
        renderEsp32Tab();
      });
    });

    root.querySelector('#b-save-fly').addEventListener('click', () => {
      setSelectedEsp32Config({
        ...structuredClone(builder),
        label: `${stats.bo.ten} · ${stats.dc.cell}S`,
        totalMassG: stats.totalMassG,
        thrustG: stats.thrustG,
        hasAltHoldSensor:
          builder.camBien.includes('bmp280') || builder.camBien.includes('vl53l1x'),
        hasOpticalFlow:
          builder.camBien.includes('pmw3901') || builder.camBien.includes('gps-m10'),
        hasImu:
          builder.camBien.includes('mpu6050') || builder.camBien.includes('icm42688'),
      });
      setActiveDroneSource('custom-esp32');
      root.querySelector('#b-saved-msg').textContent =
        '✓ Đã lưu cấu hình ESP32! Vào Phòng bay để bay thử thông số này.';
    });
  }

  function bindTabButtons() {
    root.querySelector('#tab-p-parts').addEventListener('click', () => {
      activeTab = 'parts';
      renderPartsTab();
    });
    root.querySelector('#tab-p-esp32').addEventListener('click', () => {
      activeTab = 'esp32';
      renderEsp32Tab();
    });
  }

  renderPartsTab();

  return () => {
    disposeViewer();
  };
}
