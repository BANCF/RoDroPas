const STORAGE_KEY = 'xuong_steam_pascal_v1';

const DEFAULT_GAMEPAD_CONFIG = {
  deadzone: 0.08,
  axes: {
    ngang: { index: 2, invert: false },
    doc: { index: 3, invert: true },
    ga: { index: 1, invert: true },
    xoay: { index: 0, invert: false },
  },
  armButtonIndex: 4,
};

function createDefaultState() {
  return {
    teacherUnlockAll: false,
    lowGraphics: false,
    seenFlightGuide: false,
    flightMode: 'competition', // 'competition' (Mode 2 Giữ độ cao chuẩn Enjoy AI) | 'manual' (ANGLE thuần)
    activeDroneSource: 'standard', // 'standard' | 'workshop' | 'custom-esp32'
    selectedEsp32Config: null, // cấu hình module ESP32 tự phối từ Phòng linh kiện
    rooms: {
      linhKien: { done: false, passedParts: [] },
      lapRap: { done: false, currentStep: 1 },
      kiemTra: { done: false, passedTests: [] },
      phongBay: { bestStars: {} },
    },
    gamepadConfig: structuredClone(DEFAULT_GAMEPAD_CONFIG),
  };
}

let state = loadState();
const listeners = new Set();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    return {
      ...def,
      ...parsed,
      rooms: {
        linhKien: { ...def.rooms.linhKien, ...(parsed.rooms?.linhKien || {}) },
        lapRap: { ...def.rooms.lapRap, ...(parsed.rooms?.lapRap || {}) },
        kiemTra: { ...def.rooms.kiemTra, ...(parsed.rooms?.kiemTra || {}) },
        phongBay: {
          ...def.rooms.phongBay,
          ...(parsed.rooms?.phongBay || {}),
          bestStars: { ...(parsed.rooms?.phongBay?.bestStars || {}) },
        },
      },
      gamepadConfig: {
        ...def.gamepadConfig,
        ...(parsed.gamepadConfig || {}),
        axes: {
          ngang: { ...def.gamepadConfig.axes.ngang, ...(parsed.gamepadConfig?.axes?.ngang || {}) },
          doc: { ...def.gamepadConfig.axes.doc, ...(parsed.gamepadConfig?.axes?.doc || {}) },
          ga: { ...def.gamepadConfig.axes.ga, ...(parsed.gamepadConfig?.axes?.ga || {}) },
          xoay: { ...def.gamepadConfig.axes.xoay, ...(parsed.gamepadConfig?.axes?.xoay || {}) },
        },
      },
    };
  } catch {
    return createDefaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Bỏ qua lỗi khi trình duyệt chặn localStorage
  }
}

function emit() {
  saveState();
  listeners.forEach((fn) => fn(state));
}

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setTeacherUnlockAll(enabled) {
  state.teacherUnlockAll = Boolean(enabled);
  emit();
}

export function toggleTeacherUnlockAll() {
  state.teacherUnlockAll = !state.teacherUnlockAll;
  emit();
}

export function setLowGraphics(enabled) {
  state.lowGraphics = Boolean(enabled);
  emit();
}

export function toggleLowGraphics() {
  state.lowGraphics = !state.lowGraphics;
  emit();
}

export function markFlightGuideSeen() {
  if (state.seenFlightGuide) return;
  state.seenFlightGuide = true;
  emit();
}

export function setFlightMode(mode) {
  const next = mode === 'manual' ? 'manual' : 'competition';
  if (state.flightMode === next) return;
  state.flightMode = next;
  emit();
}

export function isPartPassed(partId) {
  return state.rooms.linhKien.passedParts.includes(partId);
}

export function markPartPassed(partId, totalParts = 8) {
  const arr = state.rooms.linhKien.passedParts;
  if (!arr.includes(partId)) {
    arr.push(partId);
  }
  if (arr.length >= totalParts) {
    state.rooms.linhKien.done = true;
  }
  emit();
}

export function setAssemblyDone(done = true) {
  state.rooms.lapRap.done = Boolean(done);
  emit();
}

export function setBenchTestPassed(testNum, totalTests = 4) {
  const arr = state.rooms.kiemTra.passedTests;
  if (!arr.includes(testNum)) {
    arr.push(testNum);
  }
  if (arr.length >= totalTests) {
    state.rooms.kiemTra.done = true;
  }
  emit();
}

export function setSelectedEsp32Config(cfg) {
  state.selectedEsp32Config = cfg;
  emit();
}

export function setActiveDroneSource(src) {
  state.activeDroneSource = src;
  emit();
}

export function isRoomDone(roomId) {
  if (roomId === 'linh-kien') return Boolean(state.rooms.linhKien.done);
  if (roomId === 'lap-rap') return Boolean(state.rooms.lapRap.done);
  if (roomId === 'kiem-tra') return Boolean(state.rooms.kiemTra.done);
  if (roomId === 'phong-bay') {
    const stars = state.rooms.phongBay.bestStars;
    return Boolean(stars['bai-1'] && stars['bai-2'] && stars['bai-3']);
  }
  return false;
}

export function isRoomUnlocked(roomId) {
  if (roomId === 'linh-kien') return true;
  if (state.teacherUnlockAll) return true;
  if (roomId === 'lap-rap') return Boolean(state.rooms.linhKien.done);
  if (roomId === 'kiem-tra') return Boolean(state.rooms.lapRap.done);
  if (roomId === 'phong-bay') return Boolean(state.rooms.kiemTra.done);
  return false;
}

export function getBestStars(missionId) {
  return state.rooms.phongBay.bestStars[missionId] || 0;
}

export function getTotalStars(ids = ['bai-1', 'bai-2', 'bai-3']) {
  return ids.reduce((sum, id) => sum + getBestStars(id), 0);
}

export function saveMissionStars(missionId, stars) {
  const prev = state.rooms.phongBay.bestStars[missionId] || 0;
  const next = Math.max(0, Math.min(3, Math.round(stars)));
  if (next > prev) {
    state.rooms.phongBay.bestStars[missionId] = next;
    emit();
    return { isNewRecord: true, best: next };
  }
  return { isNewRecord: false, best: prev };
}

export function getGamepadConfig() {
  return state.gamepadConfig;
}

export function updateGamepadConfig(partial) {
  state.gamepadConfig = {
    ...state.gamepadConfig,
    ...partial,
    axes: {
      ...state.gamepadConfig.axes,
      ...(partial.axes || {}),
    },
  };
  emit();
}

export function resetGamepadConfig() {
  state.gamepadConfig = structuredClone(DEFAULT_GAMEPAD_CONFIG);
  emit();
}

export function resetProgress() {
  state = createDefaultState();
  emit();
}
