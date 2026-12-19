import './styles/main.css';
import { renderTopbar } from './ui/topbar.js';
import { renderSafetyBanner } from './ui/safetyBanner.js';
import { renderHomePage } from './pages/home.js';
import { renderComingSoonPage } from './pages/comingSoon.js';
import { mountFlightRoom } from './pages/flightRoom.js';
import { mountRobotRoom } from './pages/robotRoom.js';
import { mountPartsRoom } from './pages/partsRoom.js';
import { mountAssemblyRoom } from './pages/assemblyRoom.js';
import { mountBenchTestRoom } from './pages/benchTestRoom.js';
import { isRoomUnlocked, subscribe } from './state/progress.js';

const app = document.getElementById('app');
let cleanupCurrentPage = null;

function parseRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw || raw === '/') return 'home';
  if (['linh-kien', 'lap-rap', 'kiem-tra', 'phong-bay', 'robot'].includes(raw)) {
    return raw;
  }
  return 'home';
}

function renderRoute() {
  if (typeof cleanupCurrentPage === 'function') {
    cleanupCurrentPage();
    cleanupCurrentPage = null;
  }

  const route = parseRoute();
  app.innerHTML = '';
  app.appendChild(renderTopbar(route));

  // Kiểm tra khóa phòng (trừ trang chủ, phòng 1 và khu robot)
  if (['lap-rap', 'kiem-tra', 'phong-bay'].includes(route) && !isRoomUnlocked(route)) {
    app.appendChild(renderSafetyBanner('bar'));
    app.appendChild(
      renderComingSoonPage({
        badge: '🔒 Phòng đang khóa',
        title: 'Xong phòng trước để mở',
        desc: 'Em cần hoàn thành phòng ngay trước đó để vào phòng này. Thầy có thể bấm "Mở hết (chế độ thầy)" ở góc trên phải để dùng thử.',
        items: [
          'Phòng 1 (Phòng linh kiện): luôn mở.',
          'Phòng 2 (Xưởng lắp ráp): mở sau khi xong Phòng 1.',
          'Phòng 3 (Bàn kiểm tra): mở sau khi xong Phòng 2.',
          'Phòng 4 (Phòng bay): mở sau khi xong Phòng 3.',
        ],
      })
    );
    return;
  }

  if (route === 'home') {
    app.appendChild(renderSafetyBanner('bar'));
    app.appendChild(renderHomePage());
  } else if (route === 'linh-kien') {
    app.appendChild(renderSafetyBanner('bar'));
    cleanupCurrentPage = mountPartsRoom(app);
  } else if (route === 'lap-rap') {
    app.appendChild(renderSafetyBanner('bar'));
    cleanupCurrentPage = mountAssemblyRoom(app);
  } else if (route === 'kiem-tra') {
    app.appendChild(renderSafetyBanner('bar'));
    cleanupCurrentPage = mountBenchTestRoom(app);
  } else if (route === 'phong-bay') {
    cleanupCurrentPage = mountFlightRoom(app);
  } else if (route === 'robot') {
    cleanupCurrentPage = mountRobotRoom(app);
  }
}

window.addEventListener('hashchange', renderRoute);
subscribe(() => {
  const r = parseRoute();
  if (r === 'home') {
    renderRoute();
  } else {
    const oldBar = app.querySelector('.topbar');
    if (oldBar) oldBar.replaceWith(renderTopbar(r));
  }
});

renderRoute();
