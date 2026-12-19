/**
 * Trạng thái cấu hình drone lắp ở Xưởng lắp ráp (D05 & D06).
 * Lưu tạm localStorage để đem sang Phòng bay thử đúng hậu quả khi lắp sai.
 */
import { calcTotalMassG } from '../config/drone.js';

const BUILD_STORAGE_KEY = 'xuong_steam_drone_build_v1';

// Khối lượng cộng dồn theo đúng 10 bước lắp ráp (tổng chuẩn = 77,5 g <= 80 g)
export const STEP_MASS_ADD_G = {
  1: 13, // Khung chữ X
  2: 18, // 4 động cơ 8520 (4 × 4,5 g)
  3: 4, // 4 mạch MOSFET (4 × 1 g)
  4: 1.5, // Dây động cơ
  5: 9, // ESP32 DevKit V1
  6: 0.5, // Dây chân G 27, 25, 4, 12
  7: 2.5, // MPU6050 + dây I2C
  8: 3, // Mạch tăng áp + tụ 470 uF
  9: 18, // Pin LiPo 1S 850 mAh
  10: 8, // 4 vòng bảo vệ (6 g) + 4 cánh (2 g)
};

export function calcMassUpToStep(completedSteps) {
  let sum = 0;
  for (const s of completedSteps) {
    sum += STEP_MASS_ADD_G[s] || 0;
  }
  return Number(sum.toFixed(1));
}

export const FAULT_DEFS = [
  { key: 'wrongProp', step: 10, label: 'Cánh A/B gắn nhầm chiều', desc: 'Cánh A gắn vào động cơ quay ngược (đẩy gió lên trời)', consequence: 'Drone lật ngay về góc lắp nhầm khi tăng ga.' },
  { key: 'swappedMotors', step: 6, label: 'Đổi chỗ 2 động cơ (chân 27 ↔ 25)', desc: 'Dây tín hiệu chân G của động cơ 1 và 2 bị tráo', consequence: 'Drone lật ngay khi nhấc lên khỏi mặt đất.' },
  { key: 'reversedMotorWire', step: 4, label: 'Đảo 2 dây động cơ (quay sai chiều)', desc: 'Động cơ trước trái quay ngược chiều thiết kế', consequence: 'Cánh đẩy gió lên trên, drone lật ngay khi tăng ga.' },
  { key: 'rotatedMpu', step: 7, label: 'Cảm biến MPU6050 xoay sai hướng', desc: 'Mũi tên cảm biến không trùng đầu drone', consequence: 'Càng nghiêng bộ cân bằng càng sửa sai, drone lật.' },
  { key: 'offCenterBattery', step: 9, label: 'Pin buộc lệch về bên phải', desc: 'Trọng tâm drone lệch khỏi tâm khung chữ X', consequence: 'Drone luôn trôi về phía đặt pin khi bay.' },
  { key: 'overWeight', step: 9, label: 'Thêm phụ kiện quá 80 g (+12 g)', desc: 'Tổng khối lượng lên tới 89,5 g (> 80 g)', consequence: 'Ga tối đa vẫn không nhấc drone lên được.' },
  { key: 'missingCap470', step: 8, label: 'Thiếu tụ lọc nguồn 470 µF', desc: 'Sụt áp khi tăng ga mạnh', consequence: 'Tăng ga mạnh thì ESP32 tự khởi động lại, dừng động cơ 1 s rồi rơi.' },
  { key: 'reversedDiode', step: 3, label: 'Diode SS14 lắp ngược', desc: 'Vạch trắng hướng sai cực pin', consequence: 'Mạch bị chập, không cho bay (phải rút pin ngay).' },
  { key: 'missingResistor10k', step: 3, label: 'Thiếu điện trở kéo xuống 10 kΩ', desc: 'Chân G MOSFET bị thả nổi lúc mới bật nguồn', consequence: 'Động cơ 1 tự quay ngay khi mới cắm pin dù đang KHÓA.' },
];

export function createDefaultFaults() {
  return {
    wrongProp: false,
    swappedMotors: false,
    reversedMotorWire: false,
    rotatedMpu: false,
    offCenterBattery: false,
    overWeight: false,
    missingCap470: false,
    reversedDiode: false,
    missingResistor10k: false,
  };
}

function createDefaultBuild() {
  return {
    mode: 'guided', // 'guided' | 'free'
    currentStep: 1,
    completedSteps: [],
    faults: createDefaultFaults(),
    requestedStep: null,
  };
}

let buildState = loadBuild();

function loadBuild() {
  try {
    const raw = localStorage.getItem(BUILD_STORAGE_KEY);
    if (!raw) return createDefaultBuild();
    const p = JSON.parse(raw);
    return {
      ...createDefaultBuild(),
      ...p,
      faults: { ...createDefaultFaults(), ...(p.faults || {}) },
      completedSteps: Array.isArray(p.completedSteps) ? p.completedSteps : [],
    };
  } catch {
    return createDefaultBuild();
  }
}

function saveBuild() {
  try {
    localStorage.setItem(BUILD_STORAGE_KEY, JSON.stringify(buildState));
  } catch {
    // Bỏ qua lỗi bộ nhớ
  }
}

export function getBuildState() {
  return buildState;
}

export function setBuildMode(mode) {
  buildState.mode = mode === 'free' ? 'free' : 'guided';
  saveBuild();
}

export function completeBuildStep(stepNum) {
  if (!buildState.completedSteps.includes(stepNum)) {
    buildState.completedSteps.push(stepNum);
    buildState.completedSteps.sort((a, b) => a - b);
  }
  if (stepNum < 10) {
    buildState.currentStep = stepNum + 1;
  } else {
    buildState.currentStep = 10;
  }
  saveBuild();
}

export function setBuildStep(stepNum) {
  buildState.currentStep = Math.max(1, Math.min(10, Number(stepNum) || 1));
  saveBuild();
}

export function setRequestedBuildStep(stepNum) {
  buildState.requestedStep = stepNum;
  if (stepNum) buildState.currentStep = stepNum;
  saveBuild();
}

export function toggleBuildFault(key, val) {
  if (key in buildState.faults) {
    buildState.faults[key] = Boolean(val);
    saveBuild();
  }
}

export function clearAllFaults() {
  buildState.faults = createDefaultFaults();
  saveBuild();
}

export function resetBuild() {
  buildState = createDefaultBuild();
  saveBuild();
}

export function getBuildMassG() {
  const base =
    buildState.mode === 'free'
      ? calcTotalMassG()
      : calcMassUpToStep(buildState.completedSteps);
  return Number((base + (buildState.faults.overWeight ? 12 : 0)).toFixed(1));
}
