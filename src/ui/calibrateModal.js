/**
 * Hộp thoại Hiệu chuẩn đen trắng 2 bước cho robot dò line (docs/06-robot-do-line.md mục 3).
 */
import { ROBOT_CONFIG } from '../config/robot.js';

export function openCalibrateModal(host, sim, onPoseChanged) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const card = document.createElement('div');
    card.className = 'modal-card';
    card.style.maxWidth = '460px';
    backdrop.appendChild(card);

    let step = 1; // 1 = vạch đen, 2 = nền trắng, 3 = kết quả
    let blackVal = 0;
    let whiteVal = 0;
    let timer = 0;

    function refreshLive() {
      const row = card.querySelector('#cal-bars');
      if (!row) return;
      row.innerHTML = sim.state.sensors
        .map((v, i) => `<span>K${i + 1}<br/><b>${v}</b></span>`)
        .join('');
    }

    function render() {
      if (step === 1) {
        card.innerHTML = `
          <span class="badge or">Bước 1 / 2</span>
          <h2 style="margin-top:8px;">Hiệu chuẩn vạch đen</h2>
          <p>Kéo robot trên sa bàn sao cho <b>cảm biến 3</b> nằm trên <b>vạch đen</b> rồi bấm OK.</p>
          <div class="rb-calib-bars" id="cal-bars"></div>
          <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;">
            <button type="button" class="btn g sm" id="cal-snap-black">Đặt nhanh lên vạch đen</button>
            <button type="button" class="btn o" id="cal-ok">OK (đo vạch đen)</button>
          </div>
        `;
        card.querySelector('#cal-snap-black').addEventListener('click', () => {
          const sp = sim.getMeta().xuat_phat;
          sim.setPose(sp.x_mm, sp.y_mm, ((sp.huong_do || 0) * Math.PI) / 180);
          if (onPoseChanged) onPoseChanged();
          refreshLive();
        });
        card.querySelector('#cal-ok').addEventListener('click', () => {
          blackVal = sim.state.sensors[2];
          step = 2;
          render();
        });
      } else if (step === 2) {
        card.innerHTML = `
          <span class="badge or">Bước 2 / 2</span>
          <h2 style="margin-top:8px;">Hiệu chuẩn nền trắng</h2>
          <p>Đã đo vạch đen: <b>${blackVal}</b>. Giờ kéo robot ra <b>nền trắng</b> rồi bấm OK.</p>
          <div class="rb-calib-bars" id="cal-bars"></div>
          <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;">
            <button type="button" class="btn g sm" id="cal-snap-white">Đặt nhanh lên nền trắng</button>
            <button type="button" class="btn o" id="cal-ok">OK (đo nền trắng)</button>
          </div>
        `;
        card.querySelector('#cal-snap-white').addEventListener('click', () => {
          sim.setPose(500, 360, 0);
          if (onPoseChanged) onPoseChanged();
          refreshLive();
        });
        card.querySelector('#cal-ok').addEventListener('click', () => {
          whiteVal = sim.state.sensors[2];
          step = 3;
          render();
        });
      } else {
        const passed = blackVal > ROBOT_CONFIG.blackThreshold && whiteVal < ROBOT_CONFIG.whiteMax;
        const thr = Math.round((blackVal + whiteVal) / 2);
        if (passed) {
          sim.setThreshold(thr);
          sim.lcdPrint(`HC OK: ${thr}`);
        } else {
          sim.lcdPrint('HC chưa đạt');
        }
        card.innerHTML = `
          <span class="badge ${passed ? 'ok' : 'or'}">${passed ? '✓ Đạt' : 'Chưa đạt'}</span>
          <h2 style="margin-top:8px;">Kết quả hiệu chuẩn</h2>
          <p>
            Vạch đen: <b>${blackVal}</b> (yêu cầu &gt; 2000)<br/>
            Nền trắng: <b>${whiteVal}</b> (yêu cầu &lt; 400)<br/>
            Ngưỡng tách đen/trắng: <b>${passed ? thr : 'giữ nguyên mặc định'}</b>
          </p>
          <div style="display:flex;justify-content:flex-end;gap:8px;">
            ${passed ? '' : '<button type="button" class="btn g" id="cal-retry">Thử lại</button>'}
            <button type="button" class="btn o" id="cal-done">Xong</button>
          </div>
        `;
        const retry = card.querySelector('#cal-retry');
        if (retry) {
          retry.addEventListener('click', () => {
            step = 1;
            render();
          });
        }
        card.querySelector('#cal-done').addEventListener('click', () => {
          clearInterval(timer);
          backdrop.remove();
          resolve(passed);
        });
      }
      refreshLive();
    }

    render();
    timer = window.setInterval(refreshLive, 120);
    host.appendChild(backdrop);
  });
}
