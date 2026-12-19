/**
 * Bộ quản lý và chấm điểm Bài bay 1–3 (theo docs/03-noi-dung-bai-hoc.md mục 4).
 */
import baiBayData from '../data/bai-bay.json';

const MISSIONS_BY_ID = Object.fromEntries(
  baiBayData.baiBay.map((m) => [m.id, m])
);

export const AVAILABLE_MISSIONS = [
  { id: 'free', label: 'Tự do', title: 'Bay tự do', desc: 'Tập làm quen điều khiển trên sân 3 × 3 m.' },
  ...baiBayData.baiBay.map((m) => ({
    id: m.id,
    label: `Bài ${m.so}`,
    so: m.so,
    title: m.ten,
    desc: m.yeuCau,
    moTa3Sao: m.moTa3Sao,
    ban: m.ban,
    config: m,
  })),
];

export function createMissionEngine(missionId = 'bai-1') {
  let activeId = missionId;
  let state = createInitialState(activeId);

  function createInitialState(id) {
    const def = MISSIONS_BY_ID[id] || null;
    return {
      id,
      def,
      started: false,
      completed: false,
      failed: false,
      stars: 0,
      elapsedS: 0,
      summaryText: '',
      detailText: '',
      // Bài 1: Cất và hạ cánh
      b1ReachedAlt: false,
      b1LandingSpeedMs: 0,
      // Bài 2: Đứng yên
      b2HoldS: 0,
      b2InsideZone: false,
      b2HasEntered: false,
      b2Exits: 0,
      // Bài 3: Bay ô vuông
      b3NextCorner: 1, // 1..4, 5 = đã qua đủ 4 cọc chờ hạ cánh
      b3TouchedGroundEarly: 0,
      b3WasAirborne: false,
    };
  }

  function setMission(id) {
    activeId = id;
    state = createInitialState(id);
    return state;
  }

  function reset() {
    state = createInitialState(activeId);
    return state;
  }

  function update(phys, dt) {
    if (state.id === 'free' || state.completed || state.failed) {
      return state;
    }

    if (phys.crashed) {
      state.failed = true;
      state.summaryText = 'Drone đã rơi trước khi hoàn thành bài.';
      state.detailText = phys.crashReason || 'Hãy nhấn R để bay lại.';
      return state;
    }

    // Bắt đầu đếm giờ khi cất cánh hoặc mở khóa rời mặt đất
    if (!state.started && (phys.isAirborne || phys.altitudeM > 0.12)) {
      state.started = true;
    }

    if (state.started) {
      state.elapsedS += dt;
    }

    // Bài 1: Cất và hạ cánh
    if (state.id === 'bai-1') {
      const targetAlt = state.def?.mucTieuDoCaoM ?? 0.5;
      if (phys.altitudeM >= targetAlt) {
        state.b1ReachedAlt = true;
      }
      if (state.b1ReachedAlt && phys.justLanded && !phys.crashed) {
        const vLand = phys.lastLandingSpeedMs;
        state.b1LandingSpeedMs = vLand;
        const t3 = state.def?.tocDo3SaoMs ?? 0.5;
        const t2 = state.def?.tocDo2SaoMs ?? 1.2;
        if (vLand < t3) {
          state.stars = 3;
          state.summaryText = 'Hạ cánh rất nhẹ nhàng!';
        } else if (vLand <= t2) {
          state.stars = 2;
          state.summaryText = 'Hạ cánh tốt!';
        } else {
          state.stars = 1;
          state.summaryText = 'Hoàn thành bài, cố hạ cánh chậm hơn nhé.';
        }
        state.detailText = `Tốc độ chạm đất: ${vLand.toFixed(2).replace('.', ',')} m/s (3 sao: dưới 0,5 m/s).`;
        state.completed = true;
      }
      return state;
    }

    // Bài 2: Đứng yên
    if (state.id === 'bai-2') {
      const radius = state.def?.banKinhVongM ?? 0.5;
      const minAlt = state.def?.doCaoMinM ?? 0.5;
      const maxAlt = state.def?.doCaoMaxM ?? 1.5;
      const goalS = state.def?.thoiGianGiay ?? 10;

      const dist = Math.hypot(phys.x, phys.z);
      const inside = dist <= radius && phys.altitudeM >= minAlt && phys.altitudeM <= maxAlt;

      if (inside) {
        state.b2InsideZone = true;
        state.b2HasEntered = true;
        state.b2HoldS = Math.min(goalS, state.b2HoldS + dt);
      } else {
        if (state.b2InsideZone && state.b2HasEntered) {
          state.b2Exits += 1;
        }
        state.b2InsideZone = false;
      }

      if (state.b2HoldS >= goalS) {
        if (state.b2Exits === 0) {
          state.stars = 3;
          state.summaryText = 'Giữ vị trí cực kỳ ổn định!';
        } else if (state.b2Exits <= 2) {
          state.stars = 2;
          state.summaryText = 'Tốt lắm! Chỉ ra khỏi vòng vài lần.';
        } else {
          state.stars = 1;
          state.summaryText = 'Hoàn thành bài, luyện thêm giữ thăng bằng nhé.';
        }
        state.detailText = `Số lần ra khỏi vòng: ${state.b2Exits} (3 sao: 0 lần). Thời gian: ${state.elapsedS.toFixed(1).replace('.', ',')} s.`;
        state.completed = true;
      }
      return state;
    }

    // Bài 3: Bay ô vuông
    if (state.id === 'bai-3') {
      const corners = state.def?.coc || [
        { so: 1, x: -1.5, z: 1.5 },
        { so: 2, x: -1.5, z: -1.5 },
        { so: 3, x: 1.5, z: -1.5 },
        { so: 4, x: 1.5, z: 1.5 },
      ];
      const hitRadius = state.def?.banKinhNhanCocM ?? 0.6;
      const t3 = state.def?.thoiGian3SaoS ?? 60;
      const t2 = state.def?.thoiGian2SaoS ?? 90;

      if (phys.isAirborne) {
        state.b3WasAirborne = true;
      }

      if (state.b3NextCorner <= 4) {
        if (state.b3WasAirborne && phys.justLanded && !phys.crashed) {
          state.b3TouchedGroundEarly += 1;
        }
        const target = corners[state.b3NextCorner - 1];
        const dist = Math.hypot(phys.x - target.x, phys.z - target.z);
        if (dist <= hitRadius && phys.altitudeM >= 0.2) {
          state.b3NextCorner += 1;
        }
      } else if (phys.justLanded && !phys.crashed) {
        if (state.elapsedS < t3 && state.b3TouchedGroundEarly === 0) {
          state.stars = 3;
          state.summaryText = 'Bay ô vuông xuất sắc!';
        } else if (state.elapsedS < t2 || state.b3TouchedGroundEarly <= 1) {
          state.stars = 2;
          state.summaryText = 'Hoàn thành tốt vòng ô vuông!';
        } else {
          state.stars = 1;
          state.summaryText = 'Đã qua đủ 4 cọc và hạ cánh an toàn.';
        }
        state.detailText = `Thời gian: ${state.elapsedS.toFixed(1).replace('.', ',')} s · Chạm đất giữa chừng: ${state.b3TouchedGroundEarly} lần.`;
        state.completed = true;
      }
    }

    return state;
  }

  return {
    get state() {
      return state;
    },
    setMission,
    reset,
    update,
  };
}
