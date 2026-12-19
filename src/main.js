import './styles/main.css';
import { renderTopbar } from './ui/topbar.js';
import { renderSafetyBanner } from './ui/safetyBanner.js';
import { renderHomePage } from './pages/home.js';
import { renderComingSoonPage } from './pages/comingSoon.js';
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
    app.appendChild(
      renderComingSoonPage({
        badge: 'Bản 2 · D04',
        title: 'Phòng linh kiện (sắp mở)',
        desc: 'Trong Bản 1, thầy và các em dùng thử Phòng bay trước. Phòng linh kiện 3D sẽ được làm ở mã việc D04.',
        items: [
          'Mô hình drone 3D xoay, phóng to và nút Tách rời từng bộ phận.',
          'Bấm vào linh kiện để xem thẻ thông tin và làm mờ phần khác.',
          'Trả lời 2 câu hỏi mỗi linh kiện đọc từ src/data/linh-kien.json.',
        ],
      })
    );
  } else if (route === 'lap-rap') {
    app.appendChild(renderSafetyBanner('bar'));
    app.appendChild(
      renderComingSoonPage({
        badge: 'Bản 2 · D05–D06',
        title: 'Xưởng lắp ráp (sắp mở)',
        desc: 'Xưởng lắp ráp 10 bước kéo thả linh kiện và nối dây vào chân ESP32 sẽ được triển khai ở mã việc D05 và D06.',
        items: [
          'Chế độ Theo hướng dẫn: sai thì báo ngay, không cho qua bước.',
          'Chế độ Lắp tự do: đem drone lắp sai sang Phòng bay để thấy hậu quả.',
          'Thanh cân tự cộng khối lượng và cảnh báo đỏ khi quá 80 g.',
        ],
      })
    );
  } else if (route === 'kiem-tra') {
    app.appendChild(renderSafetyBanner('bar'));
    app.appendChild(
      renderComingSoonPage({
        badge: 'Bản 2 · D06',
        title: 'Bàn kiểm tra an toàn (sắp mở)',
        desc: '4 phép thử an toàn khi chưa gắn cánh sẽ được triển khai cùng mã việc D06.',
        items: [
          'Bật tay cầm khi công tắc khóa đang BẬT → động cơ không quay.',
          'Đẩy ga lên rồi mới bật công tắc khóa → động cơ không quay.',
          'Đang quay gạt công tắc sang TẮT → dừng ngay.',
          'Đang quay bấm Tắt tay cầm → dừng trong khoảng nửa giây.',
        ],
      })
    );
  } else if (route === 'phong-bay') {
    app.appendChild(renderSafetyBanner('bar'));
    app.appendChild(
      renderComingSoonPage({
        badge: 'Bản 1 · D02',
        title: 'Phòng bay đang được xây dựng',
        desc: 'Trang này sẽ được thay bằng mô phỏng bay 3D ở nhánh D02.',
        items: ['Mô hình bay PID Quad X bước 1/500 s.', 'Điều khiển bàn phím và tay cầm chơi game.'],
      })
    );
  } else if (route === 'robot') {
    app.appendChild(renderSafetyBanner('bar'));
    app.appendChild(
      renderComingSoonPage({
        badge: 'Khu Robot · D12–D16',
        title: 'Khu robot dò line (sẽ làm sau)',
        desc: 'Khu lập trình khối kéo thả và mô phỏng sa bàn cho các đội robot (FAnRoC) sẽ được làm sau khu drone.',
        items: [
          'Trình soạn khối Blockly kiểu zelos bằng tiếng Việt có dấu.',
          'Robot mô phỏng 2 bánh, 5 kênh cảm biến xám và siêu âm.',
          'Trình sửa sa bàn cho thầy tự tải ảnh và đặt điểm xuất phát/vật cản.',
        ],
      })
    );
  }
}

window.addEventListener('hashchange', renderRoute);
subscribe(() => {
  // Chỉ vẽ lại khi không ở trong phòng bay để không làm gián đoạn cảnh 3D
  if (parseRoute() !== 'phong-bay') {
    renderRoute();
  } else {
    const oldBar = app.querySelector('.topbar');
    if (oldBar) oldBar.replaceWith(renderTopbar('phong-bay'));
  }
});

renderRoute();
