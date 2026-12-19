/**
 * Phòng 3 — Bàn kiểm tra an toàn (chưa gắn cánh) — D06.
 * Thực hiện 4 phép thử từ docs/03-noi-dung-bai-hoc.md mục 3.
 * Qua cả 4/4 tự mở khóa Phòng 4 (Phòng bay).
 */
import kiemTraData from '../data/kiem-tra.json';
import { getState, setBenchTestPassed } from '../state/progress.js';

export function mountBenchTestRoom(container) {
  const mobileWarn = document.createElement('div');
  mobileWarn.className = 'card desktop-only-warning';
  mobileWarn.innerHTML = `
    <span class="badge or">Màn hình nhỏ</span>
    <h2 style="margin:12px 0 8px;">Hãy dùng máy tính để lắp ráp và tập bay</h2>
    <p style="color:var(--mute);margin:0 0 18px;">Bàn kiểm tra cần màn hình từ 1024 px trở lên.</p>
    <a href="#/" class="btn o">← Về trang chủ</a>
  `;
  container.appendChild(mobileWarn);

  const root = document.createElement('main');
  root.className = 'bench-root';
  container.appendChild(root);

  const tests = kiemTraData.phepThu;

  // Trạng thái tay cầm mô phỏng trên bàn kiểm tra
  let txOn = false;
  let armSwitchOn = false;
  let throttle = 1000;
  let hasSeenDisarmed = false;
  let armed = false;
  let motorsSpinning = false;
  let lastStatus = 'Tay cầm đang TẮT. Không gắn cánh khi kiểm tra an toàn.';
  let signalTimer = 0;

  function evaluateLogic(event) {
    if (event === 'tx-on') {
      hasSeenDisarmed = !armSwitchOn;
      armed = false;
      motorsSpinning = false;
      if (armSwitchOn) {
        setBenchTestPassed(1, tests.length);
        lastStatus = '✓ Phép thử 1 đạt: bật tay cầm khi công tắc đang BẬT → động cơ KHÔNG quay!';
      } else {
        lastStatus = 'Đã bật tay cầm an toàn (công tắc đang TẮT).';
      }
      return;
    }

    if (event === 'tx-off') {
      const wasSpinning = motorsSpinning;
      txOn = false;
      armed = false;
      lastStatus = wasSpinning
        ? 'Mất sóng! Đang dừng động cơ trong ~0,4 giây...'
        : 'Đã tắt tay cầm.';
      if (wasSpinning) {
        clearTimeout(signalTimer);
        signalTimer = window.setTimeout(() => {
          motorsSpinning = false;
          setBenchTestPassed(4, tests.length);
          lastStatus = '✓ Phép thử 4 đạt: mất sóng 0,4 s → 4 trục động cơ dừng hẳn!';
          render();
        }, 420);
      } else {
        motorsSpinning = false;
      }
      return;
    }

    if (event === 'arm-toggle') {
      if (!txOn) {
        lastStatus = armSwitchOn
          ? 'Đã gạt sẵn công tắc sang BẬT. Giờ bấm "Bật tay cầm" để thử Phép thử 1!'
          : 'Công tắc khóa đang TẮT.';
        return;
      }
      if (!armSwitchOn) {
        const wasSpinning = motorsSpinning;
        hasSeenDisarmed = true;
        armed = false;
        motorsSpinning = false;
        if (wasSpinning) {
          setBenchTestPassed(3, tests.length);
          lastStatus = '✓ Phép thử 3 đạt: gạt công tắc sang TẮT → động cơ dừng ngay lập tức!';
        } else {
          lastStatus = 'Đã gạt công tắc khóa về TẮT.';
        }
      } else {
        if (!hasSeenDisarmed) {
          armed = false;
          motorsSpinning = false;
          lastStatus = 'Khóa an toàn: phải gạt TẮT ít nhất 1 lần sau khi bật tay cầm!';
        } else if (throttle > 1050) {
          armed = false;
          motorsSpinning = false;
          setBenchTestPassed(2, tests.length);
          lastStatus = '✓ Phép thử 2 đạt: ga đang cao nên gạt BẬT công tắc → động cơ KHÔNG quay!';
        } else {
          armed = true;
          motorsSpinning = false;
          lastStatus = 'Đã MỞ KHÓA đúng cách! Kéo thanh Ga lên để quay 4 trục động cơ (không gắn cánh).';
        }
      }
      return;
    }

    if (event === 'throttle') {
      if (armed && txOn && armSwitchOn) {
        motorsSpinning = throttle > 1040;
        lastStatus = motorsSpinning
          ? `4 trục động cơ đang quay ở ga ${throttle}! Thử gạt TẮT (Phép thử 3) hoặc bấm "Tắt tay cầm" (Phép thử 4).`
          : 'Đã mở khóa nhưng ga đang ở 1000 (trục đứng yên).';
      } else {
        motorsSpinning = false;
      }
    }
  }

  function render() {
    const passedList = getState().rooms.kiemTra.passedTests;
    const allDone = passedList.length >= tests.length;

    root.innerHTML = `
      <section class="card bench-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <span class="badge or">Phòng 3 · Kiểm tra an toàn</span>
            <h2 style="margin:6px 0 2px;">Bàn kiểm tra (chưa gắn cánh)</h2>
          </div>
          <span class="badge ${allDone ? 'ok' : 'mute'}">${passedList.length}/${tests.length} phép thử đạt</span>
        </div>

        <div class="parts-note" style="font-size:13px;">
          <b>An toàn bắt buộc:</b> Đã tháo cả 4 cánh quạt! Luôn kiểm tra 4 phép thử này trước khi gắn cánh và bay thật.
        </div>

        <div class="motor-spin-grid">
          ${[
            { id: 'M1', pos: 'Sau phải · CW (chân 27)' },
            { id: 'M2', pos: 'Trước phải · CCW (chân 25)' },
            { id: 'M3', pos: 'Sau trái · CCW (chân 4)' },
            { id: 'M4', pos: 'Trước trái · CW (chân 12)' },
          ]
            .map(
              (m) => `
            <div class="motor-shaft">
              <div class="shaft-disc ${motorsSpinning ? 'spinning' : ''}">${m.id}</div>
              <div>
                <b>Động cơ ${m.id}</b>
                <div style="font-size:11.5px;color:var(--mute);">${m.pos}</div>
                <div style="font-size:11.5px;font-weight:700;color:${motorsSpinning ? 'var(--gr)' : 'var(--mute)'};">
                  ${motorsSpinning ? '● Trục đang quay' : '○ Đứng yên'}
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="bench-ctrl-box">
          <div class="label-cap">Tay cầm mô phỏng</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn ${txOn ? 'rd' : 'gr'} sm" id="bt-tx">
              ${txOn ? '■ Tắt tay cầm (giả lập mất sóng)' : '▶ Bật tay cầm'}
            </button>
            <button type="button" class="btn ${armSwitchOn ? 'o' : 'g'} sm" id="bt-arm">
              Công tắc khóa: <b>${armSwitchOn ? 'BẬT (2000)' : 'TẮT (1000)'}</b>
            </button>
          </div>
          <label style="font-size:13px;font-weight:600;">
            Thanh Ga: <b id="bt-ga-val">${throttle}</b>
            <input type="range" id="bt-ga" min="1000" max="1800" step="10" value="${throttle}" style="width:100%;" />
          </label>
          <div style="font-size:13px;font-weight:600;color:${motorsSpinning ? 'var(--gr)' : 'var(--ink)'};background:#fff;border:1px solid var(--line);border-radius:8px;padding:8px 10px;">
            ${lastStatus}
          </div>
        </div>
      </section>

      <section class="card bench-card">
        <div class="label-cap">4 phép thử an toàn bắt buộc</div>
        <div class="bench-tests">
          ${tests
            .map((t) => {
              const ok = passedList.includes(t.so);
              return `
                <div class="bench-test-item ${ok ? 'ok' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
                    <b>Phép thử ${t.so}</b>
                    <span class="badge ${ok ? 'ok' : 'mute'}">${ok ? '✓ Đạt' : 'Chưa làm'}</span>
                  </div>
                  <div><b>Làm:</b> ${t.lam}</div>
                  <div style="color:var(--mute);"><b>Phải thấy:</b> ${t.phaiThay}</div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <a href="#/lap-rap" class="btn g">← Quay lại Xưởng</a>
          ${
            allDone
              ? `<a href="#/phong-bay" class="btn o">✓ Đã đạt 4/4! Sang Phòng bay →</a>`
              : `<span style="font-size:12.5px;color:var(--mute);">Hoàn thành 4/4 phép thử để mở Phòng bay.</span>`
          }
        </div>
      </section>
    `;

    root.querySelector('#bt-tx').addEventListener('click', () => {
      if (txOn) {
        evaluateLogic('tx-off');
      } else {
        txOn = true;
        evaluateLogic('tx-on');
      }
      render();
    });

    root.querySelector('#bt-arm').addEventListener('click', () => {
      armSwitchOn = !armSwitchOn;
      evaluateLogic('arm-toggle');
      render();
    });

    const gaSlider = root.querySelector('#bt-ga');
    gaSlider.addEventListener('input', () => {
      throttle = Number(gaSlider.value);
      root.querySelector('#bt-ga-val').textContent = String(throttle);
      evaluateLogic('throttle');
      render();
    });
  }

  render();

  return () => {
    clearTimeout(signalTimer);
  };
}
