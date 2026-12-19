/**
 * Thông số robot dò line mặc định theo docs/06-robot-do-line.md mục 2.
 * Mọi giá trị có ghi "// ước tính" có thể sửa tại đây khi có số đo robot thật của đội.
 */

export const ROBOT_CONFIG = {
  wheelBaseMm: 120, // ước tính — khoảng cách 2 bánh
  robotWidthMm: 140, // ước tính
  robotLengthMm: 160, // ước tính
  sensorCount: 5,
  sensorSpacingMm: 15, // ước tính — 5 kênh cách nhau 15 mm ([-30, -15, 0, +15, +30])
  sensorForwardMm: 60, // ước tính — đặt trước trục bánh 60 mm
  sensorApertureRadiusMm: 6, // ước tính — bán kính vùng lấy mẫu ảnh
  sensorNoiseStd: 35, // nhiễu nhỏ thực tế, thang 0–4095
  sensorWhiteBase: 240, // dưới 400 trên nền trắng
  sensorBlackBase: 3720, // trên 2000 trên vạch đen
  blackThreshold: 2000,
  whiteMax: 400,
  maxSpeedMmS: 400, // ước tính — 0,4 m/s ở công suất 100
  rightMotorBias: 0.97, // động cơ phải yếu hơn 3% (chỉnh được)
  ultrasonicMinMm: 20,
  ultrasonicMaxMm: 2000,
  ultrasonicOffsetMm: 80, // đặt ở mũi robot
  // Hệ số tỉ lệ bám vạch dùng 3 kênh giữa (2, 3, 4)
  lineFollowKp: 36, // ước tính — độ bẻ lái theo sai lệch chuẩn hóa [-1..+1]
  lineFollowMaxTurn: 38,
  defaultJunctionDebounceMs: 18,
  defaultJunctionCheckWindowMs: 42,
};

export const ROBOT_SIM_NOTICE =
  'Chương trình chỉ chạy trong mô phỏng. Muốn chạy robot thật, làm lại bằng phần mềm của robot theo bảng đối chiếu khối.';

export function getSensorOffsetsMm() {
  const half = (ROBOT_CONFIG.sensorCount - 1) / 2;
  return Array.from(
    { length: ROBOT_CONFIG.sensorCount },
    (_, i) => (i - half) * ROBOT_CONFIG.sensorSpacingMm
  );
}
