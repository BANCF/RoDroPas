/**
 * Hộp thoại hướng dẫn điều khiển bay trực quan cho học sinh lớp 6.
 * Hiển thị tự động lần đầu vào Phòng bay và mở lại bằng phím H hoặc nút "? Hướng dẫn".
 */
export function createFlightGuideModal({ onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const card = document.createElement('div');
  card.className = 'modal-card guide-modal';
  backdrop.appendChild(card);

  card.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:8px;">
      <div>
        <span class="badge or">Hướng dẫn bay</span>
        <h2 style="margin-top:6px;">Cách điều khiển mini drone</h2>
      </div>
      <button type="button" class="btn g sm" id="guide-close">Đóng</button>
    </div>

    <div class="guide-steps">
      <div class="guide-step">
        <b>1</b>
        <div>
          <strong>Mở khóa động cơ</strong>
          <span>Kiểm tra ga về 0 (giữ <kbd>S</kbd> nếu cần), sau đó nhấn <kbd>Space</kbd>. Thẻ góc dưới trái chuyển xanh lá <em>● ĐÃ MỞ KHÓA</em>.</span>
        </div>
      </div>
      <div class="guide-step">
        <b>2</b>
        <div>
          <strong>Cất &amp; hạ cánh nhẹ</strong>
          <span>Nhấn giữ <kbd>W</kbd> để tăng ga bay lên (giữ độ cao <b>0,5–1,5 m</b>). Giữ <kbd>S</kbd> để giảm ga và hạ cánh từ từ.</span>
        </div>
      </div>
      <div class="guide-step">
        <b>3</b>
        <div>
          <strong>Lái và giữ vị trí</strong>
          <span>Dùng phím mũi tên <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> để bay ngang/tiến lùi, <kbd>A</kbd>/<kbd>D</kbd> xoay đầu. Buông phím drone tự cân bằng nhưng vẫn <b>trôi nhẹ theo đà</b>.</span>
        </div>
      </div>
    </div>

    <div class="guide-pads">
      <div class="guide-pad">
        <div class="label-cap" style="margin-bottom:8px;">Cụm phím trái · Ga &amp; Xoay</div>
        <div class="key-cross">
          <div></div>
          <div class="gk"><b>W</b><small>Tăng ga</small></div>
          <div></div>
          <div class="gk"><b>A</b><small>Xoay trái</small></div>
          <div class="gk"><b>S</b><small>Giảm ga</small></div>
          <div class="gk"><b>D</b><small>Xoay phải</small></div>
        </div>
        <div style="margin-top:8px;font-size:12.5px;color:var(--mute);text-align:center;">
          <kbd>Space</kbd> gạt công tắc Khóa / Mở khóa
        </div>
      </div>

      <div class="guide-pad">
        <div class="label-cap" style="margin-bottom:8px;">Cụm phím phải · Tiến &amp; Ngang</div>
        <div class="key-cross">
          <div></div>
          <div class="gk"><b>↑</b><small>Tiến</small></div>
          <div></div>
          <div class="gk"><b>←</b><small>Trái</small></div>
          <div class="gk"><b>↓</b><small>Lùi</small></div>
          <div class="gk"><b>→</b><small>Phải</small></div>
        </div>
        <div style="margin-top:8px;font-size:12.5px;color:var(--mute);text-align:center;">
          Buông phím để drone tự cân bằng
        </div>
      </div>
    </div>

    <div class="guide-note">
      <b>2 chế độ bay (chuyển ở góc trên phải):</b><br/>
      • <b>Thi đấu (Giữ cao — chuẩn Enjoy AI Mode 2):</b> giữ <kbd>W</kbd> bay lên, <b>buông phím tự giữ độ cao</b>, giữ <kbd>S</kbd> hạ cánh nhẹ. Góc nghiêng mượt phù hợp sân <b>3 × 3 m</b>.<br/>
      • <b>Tự chế (ANGLE thuần):</b> giống drone ESP-FC thật của đội — tự giữ ga bằng tay (giữa 1500 là đứng lơ lửng).<br/>
      <b>Mẹo nhìn hướng:</b> 2 vòng bảo vệ màu <span style="color:#d95712;font-weight:700;">cam</span> là <b>phía trước (đầu drone)</b>. Luôn bay dưới <b>1,5 m</b> và hạ cánh trước khi hết <b>3 phút pin</b>.
    </div>

    <div class="guide-shortcuts">
      <span><kbd>R</kbd> Đặt lại</span>
      <span><kbd>C</kbd> Đổi góc camera</span>
      <span><kbd>Esc</kbd> Tạm dừng</span>
      <span><kbd>H</kbd> Mở hướng dẫn</span>
    </div>

    <div style="font-size:12.5px;color:var(--mute);margin-top:10px;">
      <b>Dùng tay cầm chơi game (PS / Xbox):</b> cần trái Ga &amp; Xoay, cần phải Tiến &amp; Ngang, nút L1/LB gạt Khóa. Vào <em>"Chỉnh tay cầm game"</em> nếu cần đảo chiều trục.
    </div>

    <div style="display:flex;justify-content:flex-end;margin-top:16px;">
      <button type="button" class="btn o" id="guide-start">Bắt đầu bay ngay!</button>
    </div>
  `;

  card.querySelector('#guide-close').addEventListener('click', onClose);
  card.querySelector('#guide-start').addEventListener('click', onClose);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) onClose();
  });

  return { el: backdrop };
}
