import * as Blockly from 'blockly';
import { registerRobotBlocks, ROBOT_TOOLBOX } from '../robot/blocks.js';
import { generatePythonFromWorkspace, getSampleProgramJson } from '../robot/pythonGenerator.js';
import { createRobotSim } from '../robot/robotSim.js';
import { createFieldView } from '../robot/fieldView.js';
import { createRobotInterpreter } from '../robot/interpreter.js';
import { createLineFollowerOps } from '../robot/lineFollower.js';
import { openCalibrateModal } from '../ui/calibrateModal.js';
import { getCustomFields } from '../robot/fieldStore.js';
import { openFieldEditorModal } from '../ui/fieldEditorModal.js';
import { ROBOT_CONFIG, ROBOT_SIM_NOTICE } from '../config/robot.js';

const WS_STORAGE_KEY = 'xuong_steam_robot_ws_v1';

function formatClock(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = (s - m * 60).toFixed(1).padStart(4, '0').replace('.', ',');
  return `${String(m).padStart(2, '0')}:${r}`;
}

export function mountRobotRoom(container) {
  registerRobotBlocks();

  const root = document.createElement('div');
  root.className = 'robot-room';
  root.innerHTML = `
    <div class="robot-left">
      <div class="robot-toolbar">
        <div class="robot-toolbar-left">
          <button type="button" class="btn g sm" id="rb-btn-sample">Nạp chương trình mẫu</button>
          <button type="button" class="btn g sm" id="rb-btn-open">Mở .json</button>
          <button type="button" class="btn g sm" id="rb-btn-save">Lưu .json</button>
          <button type="button" class="btn g sm" id="rb-btn-clear">Xóa trống</button>
          <input type="file" id="rb-file-input" accept=".json,application/json" style="display:none;" />
        </div>
        <div class="robot-tabs2">
          <button type="button" class="on" id="rb-tab-blocks">Khối</button>
          <button type="button" id="rb-tab-python">Python</button>
        </div>
      </div>

      <div class="robot-editor-area">
        <div id="rb-blockly-host" class="rb-blockly-host"></div>
        <div id="rb-python-host" class="rb-python-host" style="display:none;">
          <div class="rb-py-note">Mã Python sinh tự động từ khối (chỉ để xem và đối chiếu với POJ).</div>
          <pre><code id="rb-python-code"></code></pre>
        </div>
      </div>
    </div>

    <div class="robot-right">
      <div class="rb-right-head">
        <div style="min-width:0;">
          <div class="label-cap">Sa bàn</div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:2px;">
            <select id="rb-field-select" style="padding:4px 8px;border:1px solid var(--line);border-radius:8px;font-weight:700;font-size:13px;max-width:200px;"></select>
            <button type="button" class="btn g sm" id="rb-btn-edit-field" style="padding:4px 8px;font-size:12px;">✎ Sửa / thêm</button>
          </div>
          <div style="font-size:11.5px;color:var(--mute);margin-top:2px;" id="rb-field-title">Sa bàn mẫu · 2400 × 1200 mm</div>
        </div>
        <div class="rb-ctl">
          <button type="button" class="btn gr sm" id="rb-btn-run">▶ Chạy</button>
          <button type="button" class="btn rd sm" id="rb-btn-stop">■ Dừng</button>
          <button type="button" class="btn g sm" id="rb-btn-reset" title="Đặt lại robot">↺</button>
          <button type="button" class="btn g sm" id="rb-btn-speed" title="Tốc độ mô phỏng">1×</button>
        </div>
      </div>

      <div class="rb-field-canvas-wrap">
        <canvas id="rb-field-canvas" width="1200" height="600"></canvas>
      </div>

      <div class="rb-sensors-row">
        <div style="flex:1;min-width:0;">
          <div class="label-cap" style="margin-bottom:4px;">Cảm biến xám (0–4095)</div>
          <div class="rb-bars" id="rb-bars">
            ${[1, 2, 3, 4, 5]
              .map(
                (n) =>
                  `<div><i id="rb-bar-${n}" style="height:8%;"></i><span id="rb-val-${n}">${n} · 0</span></div>`
              )
              .join('')}
          </div>
        </div>

        <div class="rb-lcd-panel">
          <div class="label-cap">Màn hình robot</div>
          <div class="rb-lcd" id="rb-lcd">Sẵn sàng</div>
          <div style="font-size:11.5px;color:var(--mute);">
            Siêu âm: <b id="rb-ultra">-- mm</b> · <b id="rb-clock">00:00,0</b>
          </div>
        </div>
      </div>

      <div class="rb-meta-bar">
        <div id="rb-points" style="display:flex;gap:6px;flex-wrap:wrap;"></div>
        <button type="button" class="btn g sm" id="rb-btn-hw" style="margin-left:auto;padding:4px 9px;font-size:12px;">Nhấn nút robot</button>
        <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:var(--mute);">
          Lệch phải
          <select id="rb-bias" style="padding:3px 6px;border-radius:6px;border:1px solid var(--line);font-size:12px;">
            <option value="0.97" selected>97%</option>
            <option value="1">100%</option>
            <option value="0.94">94%</option>
          </select>
        </label>
      </div>

      <div class="rb-notice">${ROBOT_SIM_NOTICE}</div>
    </div>
  `;
  container.appendChild(root);

  const blocklyHost = root.querySelector('#rb-blockly-host');
  const pythonHost = root.querySelector('#rb-python-host');
  const pythonCodeEl = root.querySelector('#rb-python-code');
  const canvas = root.querySelector('#rb-field-canvas');
  const lcdEl = root.querySelector('#rb-lcd');
  const ultraEl = root.querySelector('#rb-ultra');
  const clockEl = root.querySelector('#rb-clock');
  const pointsEl = root.querySelector('#rb-points');
  const titleEl = root.querySelector('#rb-field-title');

  const workspace = Blockly.inject(blocklyHost, {
    renderer: 'zelos',
    toolbox: ROBOT_TOOLBOX,
    grid: { spacing: 22, length: 2, colour: '#dfe3e8', snap: true },
    zoom: { controls: true, wheel: true, startScale: 0.9, maxScale: 1.5, minScale: 0.5 },
    trashcan: true,
    move: { scrollbars: true, drag: true, wheel: true },
  });

  workspace.registerButtonCallback('CREATE_VARIABLE', (btn) => {
    Blockly.Variables.createVariableButtonHandler(btn.getTargetWorkspace());
  });

  // Khởi tạo mô phỏng & sa bàn mặc định
  const defaultMeta = {
    ten: 'Sa bàn mẫu',
    rong_mm: 2400,
    dai_mm: 1200,
    xuat_phat: { x_mm: 320, y_mm: 600, huong_do: 0 },
    diem: [
      { ten: 'Điểm A', x_mm: 1200, y_mm: 600, ban_kinh_mm: 80 },
      { ten: 'Điểm B', x_mm: 1750, y_mm: 840, ban_kinh_mm: 80 },
    ],
    vat_can: [{ x_mm: 1900, y_mm: 520, rong_mm: 120, dai_mm: 120 }],
  };

  const sim = createRobotSim(defaultMeta, null, { rightMotorBias: ROBOT_CONFIG.rightMotorBias });

  function updateUI() {
    const st = sim.state;
    const thr = sim.getThreshold();
    for (let i = 0; i < 5; i += 1) {
      const v = st.sensors[i] ?? 0;
      const bar = root.querySelector(`#rb-bar-${i + 1}`);
      const val = root.querySelector(`#rb-val-${i + 1}`);
      if (bar) {
        bar.style.height = `${Math.max(4, Math.min(100, (v / 4095) * 100))}%`;
        bar.className = v >= thr ? 'black' : '';
      }
      if (val) val.textContent = `${i + 1} · ${v}`;
    }
    lcdEl.textContent = st.lcdLines.length ? st.lcdLines.join('\n') : ' ';
    ultraEl.textContent = `${st.ultrasonicMm} mm`;
    clockEl.textContent = formatClock(st.elapsedS);

    const meta = sim.getMeta();
    const badges = (meta.diem || []).map((pt) => {
      const done = st.reachedPoints.includes(pt.ten);
      return `<span class="badge ${done ? 'ok' : 'mute'}">${pt.ten}${done ? ' ✓' : ''}</span>`;
    });
    if (st.outOfBounds) badges.push('<span class="badge" style="background:var(--rdl);color:var(--rd);">Ra khỏi sa bàn</span>');
    if (st.hitObstacle) badges.push('<span class="badge" style="background:var(--rdl);color:var(--rd);">Chạm vật cản</span>');
    pointsEl.innerHTML = badges.join('');
  }

  const fieldView = createFieldView(canvas, sim, {
    onPoseDragged: () => updateUI(),
  });

  const fieldSelect = root.querySelector('#rb-field-select');
  let activeFieldImageUrl = './sa-ban/sa-ban-mau/sa-ban.png';
  let activeFieldId = 'sample';

  function refreshFieldSelect() {
    const customs = getCustomFields();
    fieldSelect.innerHTML = [
      `<option value="sample">Sa bàn mẫu</option>`,
      ...customs.map((f) => `<option value="${f.id}">${f.meta.ten}</option>`),
    ].join('');
    fieldSelect.value = activeFieldId;
  }

  async function selectFieldById(id) {
    activeFieldId = id;
    if (id === 'sample') {
      await loadSampleField();
      return;
    }
    const found = getCustomFields().find((f) => f.id === id);
    if (!found) {
      activeFieldId = 'sample';
      await loadSampleField();
      return;
    }
    try {
      activeFieldImageUrl = found.imageUrl;
      const pixels = await fieldView.loadFieldImage(found.imageUrl);
      titleEl.textContent = `${found.meta.ten} · ${found.meta.rong_mm} × ${found.meta.dai_mm} mm`;
      sim.setField(found.meta, pixels);
      fieldView.draw();
      updateUI();
    } catch {
      await loadSampleField();
    }
  }

  async function loadSampleField() {
    try {
      activeFieldImageUrl = './sa-ban/sa-ban-mau/sa-ban.png';
      const metaRes = await fetch('./sa-ban/sa-ban-mau/sa-ban.json');
      const meta = await metaRes.json();
      const pixels = await fieldView.loadFieldImage(activeFieldImageUrl);
      titleEl.textContent = `${meta.ten} · ${meta.rong_mm} × ${meta.dai_mm} mm`;
      sim.setField(meta, pixels);
      fieldView.draw();
      updateUI();
    } catch {
      fieldView.draw();
      updateUI();
    }
  }
  refreshFieldSelect();
  loadSampleField();

  fieldSelect.addEventListener('change', () => {
    interpreter.stop();
    selectFieldById(fieldSelect.value);
  });

  root.querySelector('#rb-btn-edit-field').addEventListener('click', () => {
    interpreter.stop();
    openFieldEditorModal(document.body, {
      initialMeta: sim.getMeta(),
      initialImageUrl: activeFieldImageUrl,
      onSaved: (savedField) => {
        activeFieldId = savedField.id;
        refreshFieldSelect();
        selectFieldById(savedField.id);
      },
    });
  });

  const lineOps = createLineFollowerOps();
  const interpreter = createRobotInterpreter({
    sim,
    lineOps,
    onCalibrate: () =>
      openCalibrateModal(document.body, sim, () => {
        fieldView.draw();
        updateUI();
      }),
    onHighlight: (id) => workspace.highlightBlock(id),
    onFrame: () => {
      fieldView.draw();
      updateUI();
    },
  });

  function updatePythonView() {
    pythonCodeEl.textContent = generatePythonFromWorkspace(workspace);
  }

  function saveWorkspaceToLocal() {
    try {
      const json = Blockly.serialization.workspaces.save(workspace);
      localStorage.setItem(WS_STORAGE_KEY, JSON.stringify(json));
    } catch {
      // Bỏ qua lỗi lưu
    }
  }

  function loadInitialWorkspace() {
    try {
      const raw = localStorage.getItem(WS_STORAGE_KEY);
      if (raw) {
        Blockly.serialization.workspaces.load(JSON.parse(raw), workspace);
        return;
      }
    } catch {
      // Dùng mẫu nếu dữ liệu lỗi
    }
    Blockly.serialization.workspaces.load(getSampleProgramJson(), workspace);
  }

  loadInitialWorkspace();
  updatePythonView();

  const onChange = (e) => {
    if (e.isUiEvent) return;
    updatePythonView();
    saveWorkspaceToLocal();
  };
  workspace.addChangeListener(onChange);

  // Điều khiển chạy / dừng / đặt lại / tốc độ
  const speedList = [0.5, 1, 2];
  let speedIdx = 1;
  const btnSpeed = root.querySelector('#rb-btn-speed');
  btnSpeed.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speedList.length;
    const s = speedList[speedIdx];
    interpreter.setSpeed(s);
    btnSpeed.textContent = `${String(s).replace('.', ',')}×`;
  });

  root.querySelector('#rb-btn-run').addEventListener('click', () => {
    if (interpreter.isRunning()) interpreter.stop();
    sim.reset();
    fieldView.draw();
    updateUI();
    interpreter.run(workspace);
  });

  root.querySelector('#rb-btn-stop').addEventListener('click', () => {
    interpreter.stop();
    fieldView.draw();
    updateUI();
  });

  root.querySelector('#rb-btn-reset').addEventListener('click', () => {
    interpreter.stop();
    sim.reset();
    fieldView.draw();
    updateUI();
  });

  root.querySelector('#rb-btn-hw').addEventListener('click', () => {
    sim.state.buttonPressed = true;
    sim.lcdPrint('Đã nhấn nút!');
    updateUI();
  });

  root.querySelector('#rb-bias').addEventListener('change', (e) => {
    sim.setRightMotorBias(Number(e.target.value));
  });

  // Tab Khối / Python
  const tabBlocks = root.querySelector('#rb-tab-blocks');
  const tabPython = root.querySelector('#rb-tab-python');
  tabBlocks.addEventListener('click', () => {
    tabBlocks.classList.add('on');
    tabPython.classList.remove('on');
    blocklyHost.style.display = 'block';
    pythonHost.style.display = 'none';
    Blockly.svgResize(workspace);
  });
  tabPython.addEventListener('click', () => {
    tabPython.classList.add('on');
    tabBlocks.classList.remove('on');
    updatePythonView();
    blocklyHost.style.display = 'none';
    pythonHost.style.display = 'flex';
  });

  // Nút quản lý tệp .json
  root.querySelector('#rb-btn-sample').addEventListener('click', () => {
    interpreter.stop();
    workspace.clear();
    Blockly.serialization.workspaces.load(getSampleProgramJson(), workspace);
    updatePythonView();
    saveWorkspaceToLocal();
  });

  root.querySelector('#rb-btn-clear').addEventListener('click', () => {
    interpreter.stop();
    workspace.clear();
    Blockly.serialization.workspaces.load(
      { blocks: { languageVersion: 0, blocks: [{ type: 'rb_on_start', x: 28, y: 24 }] } },
      workspace
    );
    updatePythonView();
    saveWorkspaceToLocal();
  });

  root.querySelector('#rb-btn-save').addEventListener('click', () => {
    const json = Blockly.serialization.workspaces.save(workspace);
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chuong-trinh-robot.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  const fileInput = root.querySelector('#rb-file-input');
  root.querySelector('#rb-btn-open').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      interpreter.stop();
      workspace.clear();
      Blockly.serialization.workspaces.load(parsed, workspace);
      updatePythonView();
      saveWorkspaceToLocal();
    } catch {
      alert('File .json không hợp lệ.');
    } finally {
      fileInput.value = '';
    }
  });

  const onResize = () => Blockly.svgResize(workspace);
  window.addEventListener('resize', onResize);
  setTimeout(onResize, 60);

  return () => {
    interpreter.stop();
    fieldView.destroy();
    window.removeEventListener('resize', onResize);
    workspace.removeChangeListener(onChange);
    workspace.dispose();
  };
}
