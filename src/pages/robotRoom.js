import * as Blockly from 'blockly';
import { registerRobotBlocks, ROBOT_TOOLBOX } from '../robot/blocks.js';
import { generatePythonFromWorkspace, getSampleProgramJson } from '../robot/pythonGenerator.js';
import { ROBOT_SIM_NOTICE } from '../config/robot.js';

const WS_STORAGE_KEY = 'xuong_steam_robot_ws_v1';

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
        <div>
          <div class="label-cap">Sa bàn</div>
          <b style="font-size:15px;" id="rb-field-title">Sa bàn mẫu · 2400 × 1200 mm</b>
        </div>
        <div class="rb-ctl">
          <button type="button" class="btn gr sm" id="rb-btn-run" disabled>▶ Chạy</button>
          <button type="button" class="btn rd sm" id="rb-btn-stop" disabled>■ Dừng</button>
          <button type="button" class="btn g sm" id="rb-btn-reset" disabled>↺</button>
          <button type="button" class="btn g sm" id="rb-btn-speed" disabled>1×</button>
        </div>
      </div>

      <div id="rb-field-slot" class="rb-field-placeholder">
        <span class="badge or">D12 xong · Tiếp D13</span>
        <p style="margin:8px 0 0;color:var(--mute);font-size:13.5px;">
          Phòng lập trình khối đã sẵn sàng. Sa bàn mô phỏng và cảm biến sẽ gắn ở nhánh <b>D13</b>.
        </p>
      </div>

      <div class="rb-notice">${ROBOT_SIM_NOTICE}</div>
    </div>
  `;
  container.appendChild(root);

  const blocklyHost = root.querySelector('#rb-blockly-host');
  const pythonHost = root.querySelector('#rb-python-host');
  const pythonCodeEl = root.querySelector('#rb-python-code');

  const workspace = Blockly.inject(blocklyHost, {
    renderer: 'zelos',
    toolbox: ROBOT_TOOLBOX,
    grid: { spacing: 22, length: 2, colour: '#dfe3e8', snap: true },
    zoom: { controls: true, wheel: true, startScale: 0.92, maxScale: 1.5, minScale: 0.5 },
    trashcan: true,
    move: { scrollbars: true, drag: true, wheel: true },
  });

  workspace.registerButtonCallback('CREATE_VARIABLE', (btn) => {
    Blockly.Variables.createVariableButtonHandler(btn.getTargetWorkspace());
  });

  function updatePythonView() {
    pythonCodeEl.textContent = generatePythonFromWorkspace(workspace);
  }

  function saveWorkspaceToLocal() {
    try {
      const json = Blockly.serialization.workspaces.save(workspace);
      localStorage.setItem(WS_STORAGE_KEY, JSON.stringify(json));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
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
      // Nạp chương trình mẫu nếu dữ liệu cũ lỗi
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

  // Chuyển tab Khối / Python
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

  // Nút quản lý chương trình .json
  root.querySelector('#rb-btn-sample').addEventListener('click', () => {
    workspace.clear();
    Blockly.serialization.workspaces.load(getSampleProgramJson(), workspace);
    updatePythonView();
    saveWorkspaceToLocal();
  });

  root.querySelector('#rb-btn-clear').addEventListener('click', () => {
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
    window.removeEventListener('resize', onResize);
    workspace.removeChangeListener(onChange);
    workspace.dispose();
  };
}
