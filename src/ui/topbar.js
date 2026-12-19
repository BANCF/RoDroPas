import { isRoomDone, isRoomUnlocked, toggleTeacherUnlockAll, getState } from '../state/progress.js';

const DRONE_ROOMS = [
  { id: 'linh-kien', num: 1, title: 'Phòng linh kiện', href: '#/linh-kien' },
  { id: 'lap-rap', num: 2, title: 'Xưởng lắp ráp', href: '#/lap-rap' },
  { id: 'kiem-tra', num: 3, title: 'Bàn kiểm tra', href: '#/kiem-tra' },
  { id: 'phong-bay', num: 4, title: 'Phòng bay', href: '#/phong-bay' },
];

export function renderTopbar(activeRoute) {
  const state = getState();
  const isRobotArea = activeRoute === 'robot';

  const header = document.createElement('header');
  header.className = 'topbar';

  const tabsHtml = isRobotArea
    ? `<span class="badge ok">Lập trình &amp; Mô phỏng sa bàn</span>`
    : DRONE_ROOMS.map((room) => {
        const done = isRoomDone(room.id);
        const unlocked = isRoomUnlocked(room.id);
        const isCurrent = activeRoute === room.id;
        const cls = ['room-tab'];
        if (done) cls.push('ok');
        if (isCurrent) cls.push('on');
        if (!unlocked) cls.push('lock');

        const badgeContent = done ? '✓' : String(room.num);
        const lockIcon = unlocked ? '' : ' 🔒';
        if (!unlocked) {
          return `<span class="${cls.join(' ')}" title="Xong phòng trước để mở"><b>${badgeContent}</b>${room.title}${lockIcon}</span>`;
        }
        return `<a href="${room.href}" class="${cls.join(' ')}"><b>${badgeContent}</b>${room.title}</a>`;
      }).join('');

  header.innerHTML = `
    <a href="#/" class="logo"><i>✦</i><span>Xưởng STEAM Pascal</span></a>
    <nav class="khu-switch" aria-label="Chọn khu học">
      <a href="#/" class="${isRobotArea ? '' : 'on'}">Drone</a>
      <a href="#/robot" class="${isRobotArea ? 'on' : ''}">Robot dò line</a>
    </nav>
    <nav class="room-tabs" aria-label="Các phòng khu drone">
      ${tabsHtml}
    </nav>
    <div class="topbar-right">
      <button type="button" class="teacher-toggle ${state.teacherUnlockAll ? 'on' : ''}" id="btn-teacher-unlock">
        ${state.teacherUnlockAll ? '✓' : '🔓'}
        <span class="txt-long">Mở hết (chế độ thầy)</span>
      </button>
    </div>
  `;

  header.querySelector('#btn-teacher-unlock').addEventListener('click', () => {
    toggleTeacherUnlockAll();
  });

  return header;
}
