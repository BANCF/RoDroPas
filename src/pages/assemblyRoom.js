/**
 * Xưởng lắp ráp drone (D05: 10 bước theo hướng dẫn + D06: chế độ Lắp tự do 9 lỗi).
 * Khớp bố cục docs/giao-dien-mau/2-xuong-lap-rap.png.
 * Hỗ trợ cả bấm chọn linh kiện -> bấm ô sáng trên khung lẫn thao tác kéo thả trực quan.
 */
import lapRapData from '../data/lap-rap.json';
import { MAX_TAKEOFF_MASS_G, MOTORS } from '../config/drone.js';
import {
  getBuildState,
  setBuildMode,
  completeBuildStep,
  setBuildStep,
  setRequestedBuildStep,
  getBuildMassG,
  resetBuild,
  FAULT_DEFS,
  toggleBuildFault,
  clearAllFaults,
} from '../state/droneBuild.js';
import { setAssemblyDone, setActiveDroneSource } from '../state/progress.js';

const STEP_HINTS = {
  1: 'Đầu drone là phía có 2 vòng bảo vệ màu cam (phía trên bản vẽ). Bấm vào mũi tên đầu drone!',
  2: 'Nhớ luật chữ X: Sau phải (M1) & Trước trái (M4) quay THUẬN; Trước phải (M2) & Sau trái (M3) quay NGƯỢC.',
  3: 'Gắn đủ 4 mạch MOSFET lên 4 tay đòn để ESP32 bật/tắt 4 động cơ an toàn.',
  4: 'Nối đủ 2 dây (đỏ/xanh hoặc trắng/đen) từ mỗi động cơ vào mạch MOSFET cùng tay đòn.',
  5: 'Đầu cổng USB của ESP32 phải hướng ra phía SAU (ngược hướng đầu drone).',
  6: 'Đúng bảng chân ESP32: M1 → chân 27 · M2 → chân 25 · M3 → chân 4 · M4 → chân 12.',
  7: 'MPU6050 đặt giữa khung, mũi tên trùng đầu drone. Nối: VCC→3V3, GND→GND, SDA→21, SCL→22.',
  8: 'Lắp mạch tăng áp 3,7 V → 5 V kèm tụ 470 µF. Nối 5V → VIN và GND → GND của ESP32.',
  9: 'Buộc pin LiPo 3,7 V 850 mAh vào đúng ô giữa bụng drone để không bị lệch trọng tâm.',
  10: 'Động cơ quay THUẬN (M1, M4) dùng Cánh A (xanh). Động cơ quay NGƯỢC (M2, M3) dùng Cánh B (cam).',
};

export function mountAssemblyRoom(container) {
  const mobileWarn = document.createElement('div');
  mobileWarn.className = 'card desktop-only-warning';
  mobileWarn.innerHTML = `
    <span class="badge or">Màn hình nhỏ</span>
    <h2 style="margin:12px 0 8px;">Hãy dùng máy tính để lắp ráp và tập bay</h2>
    <p style="color:var(--mute);margin:0 0 18px;">Xưởng lắp ráp cần màn hình từ 1024 px trở lên để thao tác linh kiện và nối dây.</p>
    <a href="#/" class="btn o">← Về trang chủ</a>
  `;
  container.appendChild(mobileWarn);

  const root = document.createElement('div');
  root.className = 'asm-root';
  container.appendChild(root);

  const steps = lapRapData.buoc;
  let errorMsg = '';
  let hintOpen = false;
  let selectedTool = null; // dùng cho chọn -> đặt
  let stepProgress = {}; // trạng thái nhỏ bên trong từng bước

  // Nếu từ Phòng bay quay lại sửa một bước cụ thể
  const req = getBuildState().requestedStep;
  if (req) {
    setBuildStep(req);
    setRequestedBuildStep(null);
  }

  function resetStepLocal(stepNum) {
    if (stepNum === 2) stepProgress = { placed: {} };
    else if (stepNum === 3) stepProgress = { placed: {} };
    else if (stepNum === 4) stepProgress = { wired: {} };
    else if (stepNum === 5) stepProgress = { usbBack: false, placed: false };
    else if (stepNum === 6) stepProgress = { src: null, wires: {} };
    else if (stepNum === 7) stepProgress = { arrowOk: true, wired: {} };
    else if (stepNum === 8) stepProgress = { hasCap: false, wired5v: false, wiredGnd: false };
    else if (stepNum === 9) stepProgress = { centered: false };
    else if (stepNum === 10) stepProgress = { props: {}, guards: false };
    else stepProgress = {};
    selectedTool = null;
  }

  resetStepLocal(getBuildState().currentStep);

  function showError(msg) {
    errorMsg = msg;
    render();
  }

  function finishCurrentStep(stepNum) {
    errorMsg = '';
    hintOpen = false;
    completeBuildStep(stepNum);
    if (stepNum === 10) {
      setAssemblyDone(true);
    }
    resetStepLocal(getBuildState().currentStep);
    render();
  }

  function renderWorkbenchSvg(bs) {
    const step = bs.currentStep;
    const doneSet = new Set(bs.completedSteps);
    const has = (n) => doneSet.has(n);

    const motorCoords = {
      m1: { x: 350, y: 310, label: 'M1 · Sau phải', pin: 27, dir: 'CW', prop: 'A' },
      m2: { x: 350, y: 110, label: 'M2 · Trước phải', pin: 25, dir: 'CCW', prop: 'B' },
      m3: { x: 150, y: 310, label: 'M3 · Sau trái', pin: 4, dir: 'CCW', prop: 'B' },
      m4: { x: 150, y: 110, label: 'M4 · Trước trái', pin: 12, dir: 'CW', prop: 'A' },
    };

    const isWireStep = step === 6 || step === 7 || step === 8;

    if (isWireStep) {
      return renderWiringBoard(step);
    }

    let partsSvg = '';

    // 4 vòng bảo vệ (khi xong bước 10 hoặc bước 1)
    for (const [id, mc] of Object.entries(motorCoords)) {
      const isFront = mc.y < 200;
      const gCol = isFront ? '#ee6a24' : '#cbd2da';
      const showGuard = has(10) || stepProgress.guards;
      partsSvg += `<circle cx="${mc.x}" cy="${mc.y}" r="56" fill="none" stroke="${showGuard ? gCol : '#e3e7ec'}" stroke-width="${showGuard ? 7 : 3}" stroke-dasharray="${showGuard ? '' : '6 5'}" />`;
    }

    // Khung chữ X
    partsSvg += `
      <line x1="150" y1="110" x2="350" y2="310" stroke="#e9ebe6" stroke-width="18" stroke-linecap="round"/>
      <line x1="350" y1="110" x2="150" y2="310" stroke="#e9ebe6" stroke-width="18" stroke-linecap="round"/>
      <rect x="206" y="150" width="88" height="120" rx="14" fill="#f1f1ee" stroke="#cfd4da" stroke-width="2"/>
    `;

    // Mũi tên hướng đầu drone (trên cùng)
    partsSvg += `
      <g class="wb-slot ${step === 1 ? 'pulse' : ''}" data-wb="front">
        <polygon points="250,42 224,78 276,78" fill="${step === 1 ? '#2f7bf6' : '#ee6a24'}" opacity="${step === 1 ? '0.88' : '0.9'}" />
        <text x="250" y="34" text-anchor="middle" font-size="12" font-weight="700" fill="#16202b">ĐẦU DRONE (vòng cam)</text>
      </g>
    `;

    if (step === 1) {
      partsSvg += `
        <g class="wb-slot" data-wb="back">
          <rect x="218" y="346" width="64" height="28" rx="8" fill="#eef1f5" stroke="#bcc4ce"/>
          <text x="250" y="364" text-anchor="middle" font-size="11" font-weight="600" fill="#5b6773">ĐUÔI</text>
        </g>
      `;
    }

    // 4 động cơ
    for (const [id, mc] of Object.entries(motorCoords)) {
      const placedDir = has(2) ? mc.dir : stepProgress.placed?.[id];
      const highlight = step === 2 && !placedDir;
      partsSvg += `
        <g class="wb-slot ${highlight ? 'pulse' : ''}" data-motor="${id}">
          <circle cx="${mc.x}" cy="${mc.y}" r="22" fill="${placedDir ? '#cfd4da' : '#dce8fc'}" stroke="${highlight ? '#2f7bf6' : '#6f7985'}" stroke-width="3"/>
          <text x="${mc.x}" y="${mc.y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="#16202b">${placedDir ? placedDir : id.toUpperCase()}</text>
          <text x="${mc.x}" y="${mc.y + (mc.y < 200 ? -30 : 38)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#5b6773">${mc.label}</text>
        </g>
      `;
    }

    // 4 mạch MOSFET trên tay đòn
    for (const [id, mc] of Object.entries(motorCoords)) {
      const mx = Math.round(250 + (mc.x - 250) * 0.56);
      const my = Math.round(210 + (mc.y - 210) * 0.56);
      const isPlaced = has(3) || Boolean(stepProgress.placed?.[id]);
      const isWired = has(4) || Boolean(stepProgress.wired?.[id]);
      if (step === 3 || isPlaced || step === 4) {
        partsSvg += `
          <g class="wb-slot ${step === 3 && !isPlaced ? 'pulse' : step === 4 && !isWired ? 'pulse' : ''}" data-mosfet="${id}">
            <rect x="${mx - 14}" y="${my - 10}" width="28" height="20" rx="4" fill="${isPlaced ? '#1d754a' : '#dce8fc'}" stroke="${step === 3 && !isPlaced ? '#2f7bf6' : '#165235'}" stroke-width="2"/>
            <text x="${mx}" y="${my + 4}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${isPlaced ? '#fff' : '#1f6fe0'}">${isWired ? '✓' : 'FET'}</text>
          </g>
        `;
      }
      if (step === 4 && isWired) {
        partsSvg += `
          <line x1="${mc.x}" y1="${mc.y}" x2="${mx}" y2="${my}" stroke="${mc.dir === 'CW' ? '#d1262b' : '#23262b'}" stroke-width="3.5"/>
        `;
      }
    }

    // ESP32 giữa khung (Bước 5)
    if (step === 5 || has(5)) {
      const okPlaced = has(5) || stepProgress.placed;
      const usbBack = has(5) || stepProgress.usbBack;
      partsSvg += `
        <g class="wb-slot ${step === 5 && !okPlaced ? 'pulse' : ''}" data-wb="esp32">
          <rect x="220" y="156" width="60" height="108" rx="6" fill="${okPlaced ? '#161b21' : '#dce8fc'}" stroke="${step === 5 ? '#2f7bf6' : '#161b21'}" stroke-width="2.5"/>
          ${
            okPlaced
              ? `<rect x="233" y="${usbBack ? 248 : 160}" width="34" height="14" rx="2" fill="#cfd4da"/>
                 <text x="250" y="212" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">ESP32</text>
                 <text x="250" y="${usbBack ? 259 : 171}" text-anchor="middle" font-size="8" font-weight="800" fill="#16202b">USB</text>`
              : `<text x="250" y="214" text-anchor="middle" font-size="11" font-weight="700" fill="#1f6fe0">Đặt ESP32</text>`
          }
        </g>
      `;
    }

    // Pin LiPo giữa bụng (Bước 9)
    if (step === 9) {
      const centered = stepProgress.centered;
      partsSvg += `
        <g class="wb-slot ${!centered ? 'pulse' : ''}" data-wb="bat-center">
          <rect x="220" y="162" width="60" height="96" rx="8" fill="${centered ? '#c9d0da' : '#dce8fc'}" stroke="${centered ? '#1f9d55' : '#2f7bf6'}" stroke-width="3" stroke-dasharray="${centered ? '' : '6 4'}"/>
          <text x="250" y="206" text-anchor="middle" font-size="10.5" font-weight="800" fill="#16202b">${centered ? 'PIN 1S' : 'CHÍNH'}</text>
          <text x="250" y="220" text-anchor="middle" font-size="10.5" font-weight="800" fill="#16202b">${centered ? '850 mAh' : 'GIỮA'}</text>
        </g>
        <g class="wb-slot" data-wb="bat-side">
          <rect x="292" y="170" width="44" height="80" rx="6" fill="#f7f8fa" stroke="#c8cfd8" stroke-dasharray="4 4"/>
          <text x="314" y="214" text-anchor="middle" font-size="9" font-weight="700" fill="#8b96a3">LỆCH</text>
        </g>
      `;
    }

    // Cánh A / B (Bước 10)
    if (step === 10 || has(10)) {
      for (const [id, mc] of Object.entries(motorCoords)) {
        const propPlaced = has(10) ? mc.prop : stepProgress.props?.[id];
        if (!propPlaced) {
          partsSvg += `
            <g class="wb-slot pulse" data-prop="${id}">
              <circle cx="${mc.x}" cy="${mc.y}" r="36" fill="rgba(47,123,246,0.16)" stroke="#2f7bf6" stroke-width="2.5" stroke-dasharray="5 4"/>
              <text x="${mc.x}" y="${mc.y + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="#1f6fe0">Gắn cánh</text>
            </g>
          `;
        } else {
          const pCol = propPlaced === 'A' ? '#1f6fe0' : '#ff7a1f';
          partsSvg += `
            <g class="wb-slot" data-prop="${id}">
              <ellipse cx="${mc.x}" cy="${mc.y}" rx="42" ry="9" transform="rotate(${mc.dir === 'CW' ? -30 : 30} ${mc.x} ${mc.y})" fill="${pCol}" opacity="0.88"/>
              <circle cx="${mc.x}" cy="${mc.y}" r="7" fill="${pCol}"/>
              <text x="${mc.x}" y="${mc.y + 3}" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">${propPlaced}</text>
            </g>
          `;
        }
      }
    }

    return `
      <svg viewBox="0 0 500 410" class="wb-svg">
        <rect x="0" y="0" width="500" height="410" fill="#f7f9fb" rx="12"/>
        ${partsSvg}
      </svg>
    `;
  }

  function renderWiringBoard(step) {
    if (step === 6) {
      const pairs = [
        { id: 'm1', label: 'MOSFET 1 (Sau phải)', pin: 27, col: '#ee6a24' },
        { id: 'm2', label: 'MOSFET 2 (Trước phải)', pin: 25, col: '#1f6fe0' },
        { id: 'm3', label: 'MOSFET 3 (Sau trái)', pin: 4, col: '#1f9d55' },
        { id: 'm4', label: 'MOSFET 4 (Trước trái)', pin: 12, col: '#8a5cf6' },
      ];
      return `
        <div class="wire-board">
          <div style="font-size:13px;color:var(--mute);margin-bottom:10px;">Bấm <b>một mạch MOSFET bên trái</b>, sau đó bấm <b>đúng chân GPIO bên phải</b> để nối dây chân G.</div>
          <div class="wire-cols">
            <div class="wire-col">
              <div class="label-cap">Chân G trên MOSFET</div>
              ${pairs
                .map((p) => {
                  const done = stepProgress.wires?.[p.id] === p.pin;
                  const active = stepProgress.src === p.id;
                  return `<button type="button" class="wire-node ${done ? 'ok' : active ? 'on' : ''}" data-wsrc="${p.id}">
                    <i style="background:${p.col}"></i>${p.label} ${done ? `→ Chân ${p.pin} ✓` : ''}
                  </button>`;
                })
                .join('')}
            </div>
            <div class="wire-col">
              <div class="label-cap">Chân GPIO trên ESP32</div>
              ${[27, 25, 4, 12]
                .map((pin) => {
                  const used = Object.values(stepProgress.wires || {}).includes(pin);
                  return `<button type="button" class="wire-node ${used ? 'ok' : ''}" data-wdst="${pin}">
                    GPIO <b>${pin}</b> ${used ? '✓' : ''}
                  </button>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (step === 7) {
      const wires = [
        { k: 'VCC', target: '3V3', col: '#d1262b' },
        { k: 'GND', target: 'GND', col: '#16202b' },
        { k: 'SDA', target: '21', col: '#1f6fe0' },
        { k: 'SCL', target: '22', col: '#ee6a24' },
      ];
      return `
        <div class="wire-board">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
            <span style="font-size:13px;color:var(--mute);">Gắn MPU6050 đúng hướng mũi tên, nối đủ 4 dây I2C.</span>
            <button type="button" class="btn g sm" id="mpu-flip">
              Hướng mũi tên: <b>${stepProgress.arrowOk ? '↑ Trùng đầu drone ✓' : '↓ Ngược đầu drone'}</b>
            </button>
          </div>
          <div class="wire-cols">
            <div class="wire-col">
              <div class="label-cap">Chân MPU6050</div>
              ${wires
                .map((w) => {
                  const done = stepProgress.wired?.[w.k] === w.target;
                  const active = stepProgress.src === w.k;
                  return `<button type="button" class="wire-node ${done ? 'ok' : active ? 'on' : ''}" data-m7src="${w.k}">
                    <i style="background:${w.col}"></i>${w.k} ${done ? `→ ${w.target} ✓` : ''}
                  </button>`;
                })
                .join('')}
            </div>
            <div class="wire-col">
              <div class="label-cap">Chân ESP32</div>
              ${['3V3', 'GND', '21', '22']
                .map((dst) => {
                  const used = Object.values(stepProgress.wired || {}).includes(dst);
                  return `<button type="button" class="wire-node ${used ? 'ok' : ''}" data-m7dst="${dst}">
                    <b>${dst}</b> ${used ? '✓' : ''}
                  </button>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    // Bước 8: Tăng áp 5V + tụ 470 uF
    return `
      <div class="wire-board">
        <div style="font-size:13px;color:var(--mute);margin-bottom:12px;">Gắn đủ 3 phần: tụ lọc nguồn <b>470 µF</b>, dây đầu ra <b>5 V → VIN</b>, và dây <b>GND → GND</b>.</div>
        <div style="display:flex;flex-direction:column;gap:8px;max-width:440px;margin:0 auto;">
          <button type="button" class="wire-node ${stepProgress.hasCap ? 'ok' : ''}" id="s8-cap">
            <i style="background:#16202b"></i>Gắn tụ 470 µF song song đầu ra 5 V ${stepProgress.hasCap ? '✓' : ''}
          </button>
          <button type="button" class="wire-node ${stepProgress.wired5v ? 'ok' : ''}" id="s8-5v">
            <i style="background:#d1262b"></i>Nối 5 V của mạch tăng áp → chân VIN của ESP32 ${stepProgress.wired5v ? '✓' : ''}
          </button>
          <button type="button" class="wire-node ${stepProgress.wiredGnd ? 'ok' : ''}" id="s8-gnd">
            <i style="background:#2b3640"></i>Nối GND của mạch tăng áp → chân GND của ESP32 ${stepProgress.wiredGnd ? '✓' : ''}
          </button>
        </div>
      </div>
    `;
  }

  function renderTrayHtml(bs) {
    if (bs.mode === 'free') {
      return `
        <div class="label-cap">Chế độ Lắp tự do</div>
        <p style="font-size:12.5px;color:var(--mute);margin:0;">Thử bật các lỗi lắp sai bên bảng phải rồi đem drone sang Phòng bay xem hậu quả thực tế.</p>
        <button type="button" class="btn g sm" id="free-clear-all">✓ Đưa về lắp đúng chuẩn</button>
        <button type="button" class="btn o sm" id="free-fly-btn">✈ Đem drone này sang Phòng bay</button>
      `;
    }

    const step = bs.currentStep;
    if (step === 1) {
      return `<div class="label-cap">Khay linh kiện</div><p style="font-size:12.5px;color:var(--mute);margin:0;">Bấm vào <b>đầu drone</b> (chỗ màu xanh có vòng bảo vệ màu cam) trên bản vẽ.</p>`;
    }
    if (step === 2) {
      return `
        <div class="label-cap">Chọn động cơ 8520</div>
        <button type="button" class="tray-part ${selectedTool === 'CW' ? 'on' : ''}" data-tool="CW"><b>Động cơ THUẬN (CW)</b><small>Dùng cho M1 (sau phải), M4 (trước trái)</small></button>
        <button type="button" class="tray-part ${selectedTool === 'CCW' ? 'on' : ''}" data-tool="CCW"><b>Động cơ NGƯỢC (CCW)</b><small>Dùng cho M2 (trước phải), M3 (sau trái)</small></button>
      `;
    }
    if (step === 3) {
      return `
        <div class="label-cap">Mạch MOSFET</div>
        <button type="button" class="tray-part on" data-tool="MOSFET"><b>MOSFET AO3400A × 4</b><small>Bấm lần lượt vào 4 ô xanh trên 4 tay đòn</small></button>
      `;
    }
    if (step === 4) {
      return `
        <div class="label-cap">Dây động cơ</div>
        <button type="button" class="tray-part on" data-tool="WIRE"><b>Cặp dây động cơ × 4</b><small>Bấm lần lượt 4 mạch MOSFET để nối 2 dây động cơ</small></button>
      `;
    }
    if (step === 5) {
      return `
        <div class="label-cap">Bo ESP32 DevKit V1</div>
        <button type="button" class="tray-part ${stepProgress.placed ? 'on' : ''}" id="s5-place"><b>Đặt ESP32 lên giữa khung</b><small>Rồi xoay đúng chiều cổng USB</small></button>
        <button type="button" class="btn g sm" id="s5-flip">↻ Xoay đầu USB (${stepProgress.usbBack ? 'Ra sau ✓' : 'Ra trước'})</button>
        <button type="button" class="btn o sm" id="s5-check">Kiểm tra bước 5</button>
      `;
    }
    if (step === 6 || step === 7 || step === 8) {
      return `<div class="label-cap">Nối dây</div><p style="font-size:12.5px;color:var(--mute);margin:0;">Thực hiện nối đúng từng cặp chân ở khu vực giữa theo đúng bảng số liệu drone.</p>`;
    }
    if (step === 9) {
      return `
        <div class="label-cap">Pin LiPo 3,7 V 850 mAh</div>
        <button type="button" class="tray-part on" data-tool="BAT"><b>Pin LiPo 1S (18 g)</b><small>Bấm đúng ô chính giữa bụng drone</small></button>
      `;
    }
    return `
      <div class="label-cap">Cánh 65 mm &amp; Vòng bảo vệ</div>
      <button type="button" class="tray-part ${selectedTool === 'A' ? 'on' : ''}" data-tool="A"><b style="color:#1f6fe0;">Cánh A × 2 (xanh)</b><small>Quay thuận (M1, M4)</small></button>
      <button type="button" class="tray-part ${selectedTool === 'B' ? 'on' : ''}" data-tool="B"><b style="color:#d95b12;">Cánh B × 2 (cam)</b><small>Quay ngược (M2, M3)</small></button>
      <button type="button" class="btn g sm" id="s10-guard">${stepProgress.guards ? '✓ Đã gắn 4 vòng bảo vệ' : 'Gắn 4 vòng bảo vệ'}</button>
    `;
  }

  function renderFreeFaultsPanel(bs) {
    const activeCount = Object.values(bs.faults).filter(Boolean).length;
    return `
      <div class="card asm-free-board">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <span class="badge or">Lắp tự do · D06</span>
            <h3 style="margin:4px 0 2px;">Thử nghiệm 9 lỗi lắp ráp thực tế</h3>
            <p style="margin:0;font-size:13px;color:var(--mute);">Tích chọn một hoặc nhiều lỗi, rồi bấm <b>Đem drone này sang Phòng bay</b> để quan sát hậu quả đúng như ngoài đời.</p>
          </div>
          <span class="badge ${activeCount ? 'or' : 'ok'}">${activeCount ? `Đang bật ${activeCount} lỗi` : 'Lắp đúng chuẩn'}</span>
        </div>
        <div class="fault-grid">
          ${FAULT_DEFS.map((f) => {
            const checked = Boolean(bs.faults[f.key]);
            return `
              <label class="fault-item ${checked ? 'on' : ''}">
                <input type="checkbox" data-fault="${f.key}" ${checked ? 'checked' : ''} />
                <div>
                  <b>${f.label} <small style="color:var(--mute);">(Bước ${f.step})</small></b>
                  <span>${f.desc}</span>
                  <em>→ ${f.consequence}</em>
                </div>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function render() {
    const bs = getBuildState();
    const step = bs.currentStep;
    const stepInfo = steps.find((s) => s.so === step) || steps[0];
    const massG = getBuildMassG();
    const overWeight = massG > MAX_TAKEOFF_MASS_G;
    const massPct = Math.min(100, (massG / MAX_TAKEOFF_MASS_G) * 100);
    const doneSet = new Set(bs.completedSteps);

    root.innerHTML = `
      <div class="card asm-progress">
        <div style="min-width:290px;">
          <div class="label-cap">${bs.mode === 'free' ? 'Chế độ Lắp tự do' : `Bước ${step}/10`}</div>
          <b style="font-size:16px;">${bs.mode === 'free' ? 'Tùy chỉnh & thử lỗi lắp ráp' : stepInfo.viec}</b>
        </div>
        <div class="asm-steps">
          ${steps
            .map((s) => {
              const cls = doneSet.has(s.so) ? 'ok' : s.so === step ? 'cur' : 'no';
              return `<button type="button" class="st-seg ${cls}" data-jump="${s.so}" title="Bước ${s.so}: ${s.viec}"></button>`;
            })
            .join('')}
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn g sm" id="asm-hint-btn">Gợi ý</button>
          <button type="button" class="btn g sm" id="asm-reset-btn">Làm lại</button>
        </div>
      </div>

      ${hintOpen ? `<div class="asm-hint-bar"><b>Gợi ý bước ${step}:</b> ${STEP_HINTS[step]}</div>` : ''}

      <div class="asm-body">
        <aside class="card asm-tray">
          ${renderTrayHtml(bs)}
          <div class="seg-mode" style="margin-top:auto;">
            <button type="button" class="${bs.mode === 'guided' ? 'on' : ''}" id="mode-guided">Theo hướng dẫn</button>
            <button type="button" class="${bs.mode === 'free' ? 'on' : ''}" id="mode-free">Lắp tự do</button>
          </div>
        </aside>

        <section class="card asm-center">
          ${
            errorMsg
              ? `<div class="asm-toast"><b>Chưa đúng!</b><p>${errorMsg}</p></div>`
              : ''
          }
          ${bs.mode === 'free' ? renderFreeFaultsPanel(bs) : renderWorkbenchSvg(bs)}
        </section>

        <aside class="card asm-right">
          <div class="label-cap">Bàn cân</div>
          <div class="asm-scale" style="color:${overWeight ? 'var(--rd)' : 'var(--ink)'};">
            ${String(massG).replace('.', ',')} g <small>/ tối đa ${MAX_TAKEOFF_MASS_G} g</small>
          </div>
          <div class="prog-bar" style="height:11px;">
            <i style="width:${massPct}%;background:${overWeight ? 'var(--rd)' : massG > 72 ? '#e2a100' : 'var(--gr)'};"></i>
          </div>
          <p style="font-size:12px;color:${overWeight ? 'var(--rd)' : 'var(--mute)'};margin:0 0 8px;">
            ${overWeight ? 'Quá 80 g! Drone sẽ không nhấc lên được.' : 'Quá 80 g thì drone không nhấc lên được.'}
          </p>

          <div class="label-cap" style="margin-top:6px;">Các bước đã xong</div>
          <div class="asm-chk">
            ${steps
              .map((s) => {
                const isDone = doneSet.has(s.so);
                const isCur = s.so === step;
                return `<button type="button" data-jump="${s.so}" class="chk-row ${isCur ? 'cur' : ''}">
                  <span style="color:${isDone ? 'var(--gr)' : isCur ? 'var(--or)' : 'var(--mute)'};font-weight:700;">${isDone ? '✓' : isCur ? '●' : '○'}</span>
                  <span>${s.so}. ${s.viec}</span>
                </button>`;
              })
              .join('')}
          </div>

          ${
            doneSet.size >= 10
              ? `<a href="#/kiem-tra" class="btn gr sm" style="margin-top:auto;">✓ Sang Bàn kiểm tra (Phòng 3) →</a>`
              : `<button type="button" class="btn g sm" id="btn-go-fly-free" style="margin-top:auto;">Sang Lắp tự do / Bay thử</button>`
          }
        </aside>
      </div>
    `;

    bindEvents(bs);
  }

  function bindEvents(bs) {
    root.querySelector('#asm-hint-btn').addEventListener('click', () => {
      hintOpen = !hintOpen;
      render();
    });
    root.querySelector('#asm-reset-btn').addEventListener('click', () => {
      resetBuild();
      errorMsg = '';
      resetStepLocal(1);
      render();
    });
    root.querySelector('#mode-guided').addEventListener('click', () => {
      setBuildMode('guided');
      errorMsg = '';
      render();
    });
    root.querySelector('#mode-free').addEventListener('click', () => {
      setBuildMode('free');
      errorMsg = '';
      render();
    });

    const freeBtn = root.querySelector('#btn-go-fly-free');
    if (freeBtn) {
      freeBtn.addEventListener('click', () => {
        setBuildMode('free');
        render();
      });
    }

    root.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = Number(btn.getAttribute('data-jump'));
        setBuildStep(s);
        errorMsg = '';
        hintOpen = false;
        resetStepLocal(s);
        render();
      });
    });

    // Chế độ Lắp tự do
    if (bs.mode === 'free') {
      root.querySelectorAll('[data-fault]').forEach((chk) => {
        chk.addEventListener('change', () => {
          toggleBuildFault(chk.getAttribute('data-fault'), chk.checked);
          render();
        });
      });
      root.querySelector('#free-clear-all')?.addEventListener('click', () => {
        clearAllFaults();
        render();
      });
      root.querySelector('#free-fly-btn')?.addEventListener('click', () => {
        setActiveDroneSource('workshop');
        window.location.hash = '#/phong-bay';
      });
      return;
    }

    // Chọn linh kiện ở khay
    root.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedTool = btn.getAttribute('data-tool');
        render();
      });
    });

    const step = bs.currentStep;

    if (step === 1) {
      root.querySelector('[data-wb="front"]')?.addEventListener('click', () => finishCurrentStep(1));
      root.querySelector('[data-wb="back"]')?.addEventListener('click', () =>
        showError('Chưa đúng! Đầu drone là phía có 2 vòng bảo vệ màu cam (phía trên).')
      );
    }

    if (step === 2) {
      const need = { m1: 'CW', m2: 'CCW', m3: 'CCW', m4: 'CW' };
      root.querySelectorAll('[data-motor]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.getAttribute('data-motor');
          if (!selectedTool) {
            showError('Hãy chọn loại động cơ (THUẬN hoặc NGƯỢC) ở khay bên trái trước.');
            return;
          }
          if (selectedTool !== need[id]) {
            showError(`Chưa đúng chiều quay cho ${id.toUpperCase()}! Góc này cần động cơ ${need[id] === 'CW' ? 'THUẬN (CW)' : 'NGƯỢC (CCW)'}.`);
            return;
          }
          stepProgress.placed[id] = selectedTool;
          errorMsg = '';
          if (Object.keys(stepProgress.placed).length === 4) {
            finishCurrentStep(2);
          } else {
            render();
          }
        });
      });
    }

    if (step === 3) {
      root.querySelectorAll('[data-mosfet]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.getAttribute('data-mosfet');
          stepProgress.placed[id] = true;
          errorMsg = '';
          if (Object.keys(stepProgress.placed).length === 4) finishCurrentStep(3);
          else render();
        });
      });
    }

    if (step === 4) {
      root.querySelectorAll('[data-mosfet]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.getAttribute('data-mosfet');
          stepProgress.wired[id] = true;
          errorMsg = '';
          if (Object.keys(stepProgress.wired).length === 4) finishCurrentStep(4);
          else render();
        });
      });
    }

    if (step === 5) {
      root.querySelector('#s5-place')?.addEventListener('click', () => {
        stepProgress.placed = true;
        errorMsg = '';
        render();
      });
      root.querySelector('#s5-flip')?.addEventListener('click', () => {
        stepProgress.placed = true;
        stepProgress.usbBack = !stepProgress.usbBack;
        errorMsg = '';
        render();
      });
      root.querySelector('#s5-check')?.addEventListener('click', () => {
        if (!stepProgress.placed) return showError('Hãy đặt bo ESP32 lên giữa khung trước.');
        if (!stepProgress.usbBack) return showError('Chưa đúng! Đầu cổng USB của ESP32 phải hướng ra phía SAU.');
        finishCurrentStep(5);
      });
    }

    if (step === 6) {
      const correctPins = Object.fromEntries(MOTORS.map((m) => [m.id, m.pin]));
      root.querySelectorAll('[data-wsrc]').forEach((b) => {
        b.addEventListener('click', () => {
          stepProgress.src = b.getAttribute('data-wsrc');
          render();
        });
      });
      root.querySelectorAll('[data-wdst]').forEach((b) => {
        b.addEventListener('click', () => {
          const pin = Number(b.getAttribute('data-wdst'));
          if (!stepProgress.src) return showError('Hãy bấm chọn một mạch MOSFET bên trái trước.');
          if (correctPins[stepProgress.src] !== pin) {
            return showError(`Chưa đúng! ${stepProgress.src.toUpperCase()} phải nối vào chân GPIO ${correctPins[stepProgress.src]}, không phải chân ${pin}.`);
          }
          stepProgress.wires[stepProgress.src] = pin;
          stepProgress.src = null;
          errorMsg = '';
          if (Object.keys(stepProgress.wires).length === 4) finishCurrentStep(6);
          else render();
        });
      });
    }

    if (step === 7) {
      const map = { VCC: '3V3', GND: 'GND', SDA: '21', SCL: '22' };
      root.querySelector('#mpu-flip')?.addEventListener('click', () => {
        stepProgress.arrowOk = !stepProgress.arrowOk;
        render();
      });
      root.querySelectorAll('[data-m7src]').forEach((b) => {
        b.addEventListener('click', () => {
          stepProgress.src = b.getAttribute('data-m7src');
          render();
        });
      });
      root.querySelectorAll('[data-m7dst]').forEach((b) => {
        b.addEventListener('click', () => {
          const dst = b.getAttribute('data-m7dst');
          if (!stepProgress.src) return showError('Hãy chọn một chân của MPU6050 bên trái trước.');
          if (map[stepProgress.src] !== dst) {
            return showError(`Chưa đúng! Chân ${stepProgress.src} của MPU6050 phải nối vào ${map[stepProgress.src]}.`);
          }
          stepProgress.wired[stepProgress.src] = dst;
          stepProgress.src = null;
          errorMsg = '';
          if (Object.keys(stepProgress.wired).length === 4) {
            if (!stepProgress.arrowOk) return showError('Chưa đúng! Hướng mũi tên MPU6050 phải trùng với đầu drone.');
            finishCurrentStep(7);
          } else render();
        });
      });
    }

    if (step === 8) {
      const checkDone = () => {
        if (stepProgress.hasCap && stepProgress.wired5v && stepProgress.wiredGnd) finishCurrentStep(8);
        else render();
      };
      root.querySelector('#s8-cap')?.addEventListener('click', () => {
        stepProgress.hasCap = true;
        checkDone();
      });
      root.querySelector('#s8-5v')?.addEventListener('click', () => {
        stepProgress.wired5v = true;
        checkDone();
      });
      root.querySelector('#s8-gnd')?.addEventListener('click', () => {
        stepProgress.wiredGnd = true;
        checkDone();
      });
    }

    if (step === 9) {
      root.querySelector('[data-wb="bat-center"]')?.addEventListener('click', () => {
        stepProgress.centered = true;
        finishCurrentStep(9);
      });
      root.querySelector('[data-wb="bat-side"]')?.addEventListener('click', () =>
        showError('Chưa đúng! Buộc pin lệch sang một bên sẽ làm drone luôn trôi về phía đó.')
      );
    }

    if (step === 10) {
      const needProp = { m1: 'A', m2: 'B', m3: 'B', m4: 'A' };
      root.querySelector('#s10-guard')?.addEventListener('click', () => {
        stepProgress.guards = true;
        if (Object.keys(stepProgress.props).length === 4) finishCurrentStep(10);
        else render();
      });
      root.querySelectorAll('[data-prop]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.getAttribute('data-prop');
          if (!selectedTool || !['A', 'B'].includes(selectedTool)) {
            return showError('Hãy chọn Cánh A (xanh) hoặc Cánh B (cam) ở khay bên trái trước.');
          }
          if (selectedTool !== needProp[id]) {
            return showError(
              `Chưa đúng: cánh ${selectedTool} không lắp vào góc ${id.toUpperCase()}! Động cơ này phải dùng cánh ${needProp[id]}, nếu lắp nhầm sẽ đẩy gió lên và drone lật.`
            );
          }
          stepProgress.props[id] = selectedTool;
          errorMsg = '';
          if (Object.keys(stepProgress.props).length === 4 && stepProgress.guards) {
            finishCurrentStep(10);
          } else {
            render();
          }
        });
      });
    }
  }

  render();
  return () => {};
}
