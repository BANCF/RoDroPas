import {
  getState,
  isRoomDone,
  isRoomUnlocked,
  getBestStars,
  getTotalStars,
  toggleTeacherUnlockAll,
} from '../state/progress.js';
import { calcTotalMassG, MAX_TAKEOFF_MASS_G } from '../config/drone.js';
import linhKienData from '../data/linh-kien.json';
import lapRapData from '../data/lap-rap.json';
import kiemTraData from '../data/kiem-tra.json';
import baiBayData from '../data/bai-bay.json';

function starsHtml(count) {
  let out = '';
  for (let i = 1; i <= 3; i += 1) {
    out += i <= count ? '★' : '<span class="off">★</span>';
  }
  return `<span class="stars">${out}</span>`;
}

export function renderHomePage() {
  const state = getState();
  const totalMass = calcTotalMassG().toFixed(1).replace('.', ',');
  const totalStars = getTotalStars(['bai-1', 'bai-2', 'bai-3']);

  const rooms = [
    {
      id: 'linh-kien',
      num: 1,
      title: 'Phòng linh kiện',
      desc: 'Xoay xem từng linh kiện 3D, đọc thẻ thông tin và trả lời câu hỏi.',
      meta: `${linhKienData.linhKien.length} linh kiện · 16 câu hỏi`,
      href: '#/linh-kien',
      stage: 'Bản 2 (D04)',
    },
    {
      id: 'lap-rap',
      num: 2,
      title: 'Xưởng lắp ráp',
      desc: 'Lắp drone theo đúng thứ tự, nối dây vào chân ESP32 và cân khối lượng.',
      meta: `${lapRapData.buoc.length} bước lắp · khoảng ${totalMass}/${MAX_TAKEOFF_MASS_G} g`,
      href: '#/lap-rap',
      stage: 'Bản 2 (D05–D06)',
    },
    {
      id: 'kiem-tra',
      num: 3,
      title: 'Bàn kiểm tra',
      desc: 'Làm 4 phép thử an toàn khi chưa gắn cánh trước khi ra sân bay.',
      meta: `${kiemTraData.phepThu.length} phép thử an toàn`,
      href: '#/kiem-tra',
      stage: 'Bản 2 (D06)',
    },
    {
      id: 'phong-bay',
      num: 4,
      title: 'Phòng bay',
      desc: 'Tập bay chiếc mini drone tự chế bằng bàn phím hoặc tay cầm chơi game.',
      meta: `${baiBayData.baiBay.length} bài bay · đạt ${totalStars}/9 sao (Bài 1–3)`,
      href: '#/phong-bay',
      stage: 'Bản 1 (D02–D03)',
      extraHtml: `
        <div style="font-size:12px;color:var(--mute);display:flex;flex-direction:column;gap:3px;margin-top:2px;">
          <div style="display:flex;justify-content:space-between;"><span>Bài 1: Cất &amp; hạ cánh</span>${starsHtml(getBestStars('bai-1'))}</div>
          <div style="display:flex;justify-content:space-between;"><span>Bài 2: Đứng yên</span>${starsHtml(getBestStars('bai-2'))}</div>
          <div style="display:flex;justify-content:space-between;"><span>Bài 3: Bay ô vuông</span>${starsHtml(getBestStars('bai-3'))}</div>
        </div>
      `,
    },
  ];

  const wrap = document.createElement('main');
  wrap.className = 'page-wrap';

  const cardsHtml = rooms
    .map((r) => {
      const done = isRoomDone(r.id);
      const unlocked = isRoomUnlocked(r.id);
      const cls = ['card', 'room-card'];
      if (done) cls.push('done');
      else if (unlocked) cls.push('active');
      else cls.push('locked');

      const statusBadge = done
        ? '<span class="badge ok">✓ Đã xong</span>'
        : unlocked
          ? '<span class="badge or">Đã mở</span>'
          : '<span class="badge mute">🔒 Đang khóa</span>';

      const footBtn = unlocked
        ? `<a href="${r.href}" class="btn o sm">${r.id === 'phong-bay' ? 'Vào tập bay →' : 'Vào phòng →'}</a>`
        : `<button type="button" class="btn g sm" disabled>Chưa mở</button>`;

      return `
        <article class="${cls.join(' ')}" data-room="${r.id}">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div class="room-num">${done ? '✓' : r.num}</div>
            ${statusBadge}
          </div>
          <h3>${r.title}</h3>
          <p>${r.desc}</p>
          <div class="room-meta">${r.meta}</div>
          ${r.extraHtml || ''}
          ${
            unlocked
              ? ''
              : '<div class="room-lock-note">🔒 Xong phòng trước để mở</div>'
          }
          <div class="room-foot">
            <span style="font-size:12px;color:var(--mute);font-weight:600;">${r.stage}</span>
            ${footBtn}
          </div>
        </article>
      `;
    })
    .join('');

  wrap.innerHTML = `
    <section class="hero">
      <div>
        <span class="badge">Trường Tiểu học – THCS Pascal · Ngày hội STEAM 4/2027</span>
        <h1>Xưởng STEAM Pascal</h1>
        <p>Chọn khu học để bắt đầu. Ở khu drone, em đi lần lượt qua 4 phòng từ tìm hiểu linh kiện đến tập bay chiếc mini drone tự chế.</p>
      </div>
      <div class="hero-actions">
        <button type="button" class="btn ${state.teacherUnlockAll ? 'g' : 'o'}" id="hero-teacher-btn">
          ${state.teacherUnlockAll ? '🔒 Khóa lại theo thứ tự' : '🔓 Mở hết (chế độ thầy)'}
        </button>
      </div>
    </section>

    <div class="section-head">
      <h2>Khu drone — 4 phòng học</h2>
      <span style="font-size:13px;color:var(--mute);">
        ${state.teacherUnlockAll ? 'Đang bật chế độ thầy: mở sẵn tất cả các phòng để dùng thử.' : 'Hoàn thành từng phòng để mở phòng tiếp theo.'}
      </span>
    </div>

    <section class="rooms-grid">
      ${cardsHtml}
    </section>

    <section class="card area-card">
      <div>
        <span class="badge mute">Khu thứ hai · D12–D16</span>
        <h3>Khu robot dò line</h3>
        <p>Lập trình khối kéo thả và chạy thử trên sa bàn mô phỏng cho các đội robot (FAnRoC). Sẽ triển khai sau khu drone.</p>
      </div>
      <a href="#/robot" class="btn g">Xem giới thiệu →</a>
    </section>
  `;

  wrap.querySelector('#hero-teacher-btn').addEventListener('click', () => {
    toggleTeacherUnlockAll();
  });

  return wrap;
}
