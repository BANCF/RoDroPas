/**
 * Số liệu drone và tay cầm theo docs/02-so-lieu-drone.md.
 * Mọi giá trị có ghi "// ước tính" có thể chỉnh trực tiếp tại đây khi có số cân/đo thật.
 *
 * LƯU Ý KHỐI LƯỢNG:
 * Bảng mục 1 trong docs/02-so-lieu-drone.md cộng ra 87 g, vượt ngưỡng 80 g.
 * Theo xác nhận với thầy Bằng, tạm điều chỉnh về tổng 77,5 g (khớp ảnh mẫu 2-xuong-lap-rap.png)
 * để drone bay được trong mô phỏng. Khi có số cân thật, thầy cập nhật lại bảng PARTS bên dưới.
 */

export const MAX_TAKEOFF_MASS_G = 80; // quá 80 g thì drone không nhấc lên được
export const WHEELBASE_MM = 110; // khoảng cách 2 động cơ chéo nhau

export const PARTS = [
  { id: 'khung', name: 'Khung chữ X in 3D', qty: 1, massG: 13 }, // ước tính (gốc tài liệu: 15 g)
  { id: 'dong-co', name: 'Động cơ 8520, 3,7 V', qty: 4, massG: 4.5 }, // ước tính (gốc tài liệu: 5 g)
  { id: 'canh-a', name: 'Cánh 65 mm loại A (thuận chiều kim đồng hồ)', qty: 2, massG: 0.5 }, // ước tính
  { id: 'canh-b', name: 'Cánh 65 mm loại B (ngược chiều kim đồng hồ)', qty: 2, massG: 0.5 }, // ước tính
  { id: 'esp32', name: 'ESP32 DevKit V1, 30 chân', qty: 1, massG: 9 }, // ước tính (gốc tài liệu: 10 g)
  { id: 'mpu6050', name: 'Cảm biến nghiêng MPU6050 (GY-521)', qty: 1, massG: 2 }, // ước tính
  { id: 'mosfet', name: 'Mạch MOSFET AO3400A + diode SS14 + điện trở 10 kΩ', qty: 4, massG: 1 }, // ước tính
  { id: 'tang-ap', name: 'Mạch tăng áp 3,7 V lên 5 V, kèm tụ 470 µF', qty: 1, massG: 3 }, // ước tính
  { id: 'pin', name: 'Pin LiPo 3,7 V 850 mAh 25C', qty: 1, massG: 18 }, // ước tính (gốc tài liệu: 20 g)
  { id: 'vong', name: 'Vòng bảo vệ cánh (2 vòng trước màu cam)', qty: 4, massG: 1.5 }, // ước tính (gốc tài liệu: 2 g)
  { id: 'day', name: 'Dây nối', qty: 1, massG: 2.5 }, // ước tính (gốc tài liệu: 3 g)
];

export function calcTotalMassG(parts = PARTS) {
  return parts.reduce((sum, p) => sum + p.qty * p.massG, 0);
}

/**
 * Vị trí và chiều quay động cơ nhìn từ trên xuống, đầu drone hướng -z.
 * dir: 1 = thuận chiều kim đồng hồ (CW, cánh A), -1 = ngược chiều kim đồng hồ (CCW, cánh B).
 */
export const ARM_HALF_MM = 38.9;

export const MOTORS = [
  { id: 'm1', number: 1, position: 'Sau phải', pin: 27, dir: 1, directionLabel: 'Thuận chiều kim đồng hồ', prop: 'A', x: ARM_HALF_MM, z: ARM_HALF_MM },
  { id: 'm2', number: 2, position: 'Trước phải', pin: 25, dir: -1, directionLabel: 'Ngược chiều kim đồng hồ', prop: 'B', x: ARM_HALF_MM, z: -ARM_HALF_MM },
  { id: 'm3', number: 3, position: 'Sau trái', pin: 4, dir: -1, directionLabel: 'Ngược chiều kim đồng hồ', prop: 'B', x: -ARM_HALF_MM, z: ARM_HALF_MM },
  { id: 'm4', number: 4, position: 'Trước trái', pin: 12, dir: 1, directionLabel: 'Thuận chiều kim đồng hồ', prop: 'A', x: -ARM_HALF_MM, z: -ARM_HALF_MM },
];

export const WIRING = {
  esp32BoostOut: { vin: 'VIN', gnd: 'GND' },
  mpu6050: { vcc: '3V3', gnd: 'GND', sda: 21, scl: 22 },
  mosfetGatePins: { m1: 27, m2: 25, m3: 4, m4: 12 },
};

export const CONTROLLER = {
  baudRate: 115200,
  signalTimeoutS: 0.4, // quá 0,4 giây không có dòng mới thì coi như mất sóng
  min: 1000,
  mid: 1500,
  max: 2000,
  gaMin: 1000,
  gaMaxBeginner: 1800, // tối đa 1800 khi mới tập
  armThreshold: 1500,
  gaArmMax: 1020, // ngưỡng nhỏ cho sai số cần gạt khi kiểm tra ga = 0
  channels: {
    ngang: { index: 0, pin: 33, label: 'Ngang' },
    doc: { index: 1, pin: 32, label: 'Dọc' },
    ga: { index: 2, pin: 34, label: 'Ga' },
    xoay: { index: 3, pin: 35, label: 'Xoay' },
    khoa: { index: 4, pin: 25, label: 'Khóa' },
  },
  stickErrorLine: 'LOI: can gat khong o giua luc bat may',
  stickErrorMessage: 'Tay cầm báo cần gạt không ở giữa. Rút ra, không chạm cần, cắm lại.',
};

export const FLIGHT_PHYSICS = {
  maxThrustPerMotorG: 35, // ước tính (tổng 140 g)
  motorLagS: 0.03, // ước tính
  maxTiltDeg: 55, // mặc định chế độ ANGLE của Betaflight
  angleStickMaxTiltDeg: 22, // góc nghiêng tối đa chế độ tự chế ANGLE thuần
  competitionMaxTiltDeg: 16, // góc nghiêng tối đa chế độ thi đấu trong nhà (sân 3 × 3 m, Enjoy AI)
  manualMaxTiltDeg: 22, // góc nghiêng tối đa chế độ tự chế ANGLE thuần
  maxYawRateDegS: 200, // ước tính (tay cầm tối đa)
  keyboardYawRateDegS: 115, // tốc độ xoay mượt khi dùng phím A/D
  altHoldClimbRateMs: 1.0, // tốc độ bay lên tối đa chế độ Thi đấu (Giữ độ cao)
  altHoldDescendRateMs: 0.72, // tốc độ hạ xuống mượt (hạ cánh nhẹ < 0,5 m/s)
  altHoldKp: 4.5, // ước tính — PID giữ độ cao (tới hạn damping, không vọt)
  altHoldKd: 3.4, // ước tính — PID giữ độ cao
  groundEffectHeightM: 0.25, // hiệu ứng đệm khí sát mặt đất
  groundEffectGain: 0.08, // ước tính
  stickExpo: 0.35, // đường cong expo mượt quanh tâm cần (chuẩn thi đấu)
  hoverThrottleNorm: 0.554, // điểm treo ~77,5 g / 140 g, dùng cho Throttle Expo chế độ tự chế
  flightDurationS: 180, // 3 phút theo quy định an toàn của đội
  crashSpeedMs: 2.0, // chạm đất nhanh hơn 2 m/s tính là rơi
  crashTiltNearGroundDeg: 80, // nghiêng quá 80° sát đất tính là rơi
  maxSafeAltitudeM: 1.5, // bay cao hơn 1,5 m thì nhắc hạ xuống
  fixedDt: 1 / 500, // bước thời gian cố định 1/500 giây
  gravity: 9.81,
  linearDrag: 0.85, // ước tính — lực cản không khí (giữ quán tính trôi tự nhiên)
  competitionLinearDrag: 1.05, // lực cản sân trong nhà 3 × 3 m
  verticalDrag: 0.55, // ước tính
  // Bộ điều khiển PID cho chế độ ANGLE
  pidRollPitch: { kp: 5.2, ki: 0.15, kd: 1.4 }, // ước tính
  pidYaw: { kp: 3.4 }, // ước tính
  // Giới hạn mô-men xoay / đáp ứng quán tính (rad/s^2 trên mỗi đơn vị trộn)
  inertiaRollPitch: 0.00018, // ước tính
  inertiaYaw: 0.00032, // ước tính
  yawTorqueScale: 0.025, // ước tính
};

export const SAFETY_NOTICE =
  'Bay giỏi trên máy chưa chắc bay được ngoài sân. Luôn tập với thầy trước khi bay thật.';
