/**
 * Trình sửa sa bàn của thầy (D15):
 * Tải ảnh, nhập kích thước mm, bấm đặt điểm xuất phát & hướng, thêm điểm cần đến,
 * vẽ vật cản hình chữ nhật, lưu vào danh sách sa bàn hoặc tải về sa-ban.json.
 */
import { saveCustomField, exportFieldJsonFile } from '../robot/fieldStore.js';

export function openFieldEditorModal(host, { initialMeta, initialImageUrl, onSaved }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const card = document.createElement('div');
  card.className = 'modal-card';
  card.style.maxWidth = '860px';
  backdrop.appendChild(card);

  const meta = structuredClone(
    initialMeta || {
      ten: 'Sa bàn mới',
      rong_mm: 2400,
      dai_mm: 1200,
      xuat_phat: { x_mm: 200, y_mm: 600, huong_do: 0 },
      diem: [],
      vat_can: [],
    }
  );
  if (initialMeta?.ten === 'Sa bàn mẫu') {
    meta.ten = 'Sa bàn tùy chỉnh';
  }
  let imageUrl = initialImageUrl || './sa-ban/sa-ban-mau/sa-ban.png';
  let tool = 'start'; // 'start' | 'point' | 'obstacle'
  let dragStart = null;
  let dragCur = null;
  let imgObj = null;

  card.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
      <div>
        <span class="badge or">Dành cho giáo viên · D15</span>
        <h2 style="margin-top:4px;">Trình sửa sa bàn</h2>
      </div>
      <button type="button" class="btn g sm" id="fe-close">Đóng</button>
    </div>

    <div style="display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:8px;margin-bottom:10px;font-size:12.5px;">
      <label>Tên sa bàn<br/><input type="text" id="fe-name" value="${meta.ten}" style="width:100%;padding:6px 8px;border:1px solid var(--line);border-radius:8px;" /></label>
      <label>Rộng (mm)<br/><input type="number" id="fe-w" value="${meta.rong_mm}" min="200" max="10000" style="width:100%;padding:6px 8px;border:1px solid var(--line);border-radius:8px;" /></label>
      <label>Dài (mm)<br/><input type="number" id="fe-h" value="${meta.dai_mm}" min="200" max="10000" style="width:100%;padding:6px 8px;border:1px solid var(--line);border-radius:8px;" /></label>
      <label>Hướng (°)<br/><input type="number" id="fe-deg" value="${meta.xuat_phat.huong_do}" min="0" max="360" style="width:100%;padding:6px 8px;border:1px solid var(--line);border-radius:8px;" /></label>
    </div>

    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
      <button type="button" class="mission-chip on" data-tool="start">1. Đặt xuất phát</button>
      <button type="button" class="mission-chip" data-tool="point">2. Thêm điểm cần đến</button>
      <button type="button" class="mission-chip" data-tool="obstacle">3. Vẽ vật cản (kéo)</button>
      <label class="btn g sm" style="margin-left:auto;">
        Tải ảnh sa bàn (.png/.jpg)
        <input type="file" id="fe-img-input" accept="image/png,image/jpeg" style="display:none;" />
      </label>
    </div>

    <canvas id="fe-canvas" width="960" height="480" style="width:100%;border:1px solid var(--line);border-radius:10px;background:#fbfaf6;cursor:crosshair;"></canvas>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0;font-size:12.5px;">
      <div style="background:#f7f8fa;border:1px solid var(--line);border-radius:8px;padding:8px 10px;">
        <b>Danh sách điểm</b>
        <div id="fe-points-list" style="margin-top:4px;display:flex;flex-direction:column;gap:4px;"></div>
      </div>
      <div style="background:#f7f8fa;border:1px solid var(--line);border-radius:8px;padding:8px 10px;">
        <b>Danh sách vật cản</b>
        <div id="fe-obs-list" style="margin-top:4px;display:flex;flex-direction:column;gap:4px;"></div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <button type="button" class="btn g" id="fe-export">Tải về sa-ban.json</button>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn g" id="fe-cancel">Hủy</button>
        <button type="button" class="btn o" id="fe-save">Lưu sa bàn</button>
      </div>
    </div>
    <div id="fe-msg" style="margin-top:6px;font-size:12.5px;color:var(--rd);"></div>
  `;

  host.appendChild(backdrop);

  const canvas = card.querySelector('#fe-canvas');
  const ctx = canvas.getContext('2d');
  const msgEl = card.querySelector('#fe-msg');

  function loadImg(url) {
    const im = new Image();
    im.onload = () => {
      imgObj = im;
      draw();
    };
    im.src = url;
  }
  loadImg(imageUrl);

  function renderLists() {
    const ptsEl = card.querySelector('#fe-points-list');
    ptsEl.innerHTML = meta.diem.length
      ? meta.diem
          .map(
            (p, idx) =>
              `<div style="display:flex;justify-content:space-between;align-items:center;"><span>${p.ten} (${p.x_mm}, ${p.y_mm} mm)</span><button type="button" class="btn g sm" data-del-pt="${idx}" style="padding:2px 6px;font-size:11px;">Xóa</button></div>`
          )
          .join('')
      : '<span style="color:var(--mute);">Chưa có điểm nào.</span>';
    ptsEl.querySelectorAll('[data-del-pt]').forEach((b) => {
      b.addEventListener('click', () => {
        meta.diem.splice(Number(b.getAttribute('data-del-pt')), 1);
        renderLists();
        draw();
      });
    });

    const obsEl = card.querySelector('#fe-obs-list');
    obsEl.innerHTML = meta.vat_can.length
      ? meta.vat_can
          .map(
            (o, idx) =>
              `<div style="display:flex;justify-content:space-between;align-items:center;"><span>VC ${idx + 1} (${o.x_mm}, ${o.y_mm} · ${o.rong_mm}×${o.dai_mm})</span><button type="button" class="btn g sm" data-del-obs="${idx}" style="padding:2px 6px;font-size:11px;">Xóa</button></div>`
          )
          .join('')
      : '<span style="color:var(--mute);">Chưa có vật cản.</span>';
    obsEl.querySelectorAll('[data-del-obs]').forEach((b) => {
      b.addEventListener('click', () => {
        meta.vat_can.splice(Number(b.getAttribute('data-del-obs')), 1);
        renderLists();
        draw();
      });
    });
  }

  function draw() {
    const W = canvas.width;
    const H = canvas.height;
    const sx = W / meta.rong_mm;
    const sy = H / meta.dai_mm;
    ctx.clearRect(0, 0, W, H);
    if (imgObj) ctx.drawImage(imgObj, 0, 0, W, H);

    // Vật cản
    for (const o of meta.vat_can) {
      ctx.fillStyle = 'rgba(139,150,163,0.65)';
      ctx.strokeStyle = '#55606e';
      ctx.lineWidth = 2;
      ctx.fillRect(o.x_mm * sx, o.y_mm * sy, o.rong_mm * sx, o.dai_mm * sy);
      ctx.strokeRect(o.x_mm * sx, o.y_mm * sy, o.rong_mm * sx, o.dai_mm * sy);
    }

    // Kéo tạo vật cản mới
    if (tool === 'obstacle' && dragStart && dragCur) {
      const x = Math.min(dragStart.x, dragCur.x);
      const y = Math.min(dragStart.y, dragCur.y);
      const w = Math.abs(dragCur.x - dragStart.x);
      const h = Math.abs(dragCur.y - dragStart.y);
      ctx.strokeStyle = '#1f6fe0';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x * sx, y * sy, w * sx, h * sy);
      ctx.setLineDash([]);
    }

    // Điểm cần đến
    for (const p of meta.diem) {
      ctx.beginPath();
      ctx.arc(p.x_mm * sx, p.y_mm * sy, (p.ban_kinh_mm || 80) * sx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(238,106,36,0.18)';
      ctx.fill();
      ctx.strokeStyle = '#ee6a24';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ee6a24';
      ctx.font = 'bold 18px "Be Vietnam Pro", Inter, sans-serif';
      ctx.fillText(p.ten, p.x_mm * sx + 10, p.y_mm * sy - 10);
    }

    // Xuất phát & mũi tên hướng
    const sp = meta.xuat_phat;
    const rad = (sp.huong_do * Math.PI) / 180;
    const px = sp.x_mm * sx;
    const py = sp.y_mm * sy;
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(31,157,85,0.28)';
    ctx.fill();
    ctx.strokeStyle = '#1f9d55';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(rad) * 34, py + Math.sin(rad) * 34);
    ctx.stroke();
  }

  function toMm(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - r.left) / r.width) * meta.rong_mm),
      y: Math.round(((e.clientY - r.top) / r.height) * meta.dai_mm),
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pt = toMm(e);
    if (tool === 'start') {
      meta.xuat_phat.x_mm = pt.x;
      meta.xuat_phat.y_mm = pt.y;
      draw();
    } else if (tool === 'point') {
      const label = `Điểm ${String.fromCharCode(65 + meta.diem.length)}`;
      meta.diem.push({ ten: label, x_mm: pt.x, y_mm: pt.y, ban_kinh_mm: 80 });
      renderLists();
      draw();
    } else if (tool === 'obstacle') {
      dragStart = pt;
      dragCur = pt;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (tool !== 'obstacle' || !dragStart) return;
    dragCur = toMm(e);
    draw();
  });

  canvas.addEventListener('pointerup', () => {
    if (tool !== 'obstacle' || !dragStart || !dragCur) return;
    const x = Math.min(dragStart.x, dragCur.x);
    const y = Math.min(dragStart.y, dragCur.y);
    const w = Math.abs(dragCur.x - dragStart.x);
    const h = Math.abs(dragCur.y - dragStart.y);
    if (w >= 20 && h >= 20) {
      meta.vat_can.push({ x_mm: x, y_mm: y, rong_mm: w, dai_mm: h });
      renderLists();
    }
    dragStart = null;
    dragCur = null;
    draw();
  });

  // Chọn công cụ
  card.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tool = btn.getAttribute('data-tool');
      card.querySelectorAll('[data-tool]').forEach((b) => b.classList.remove('on'));
      btn.classList.add('on');
    });
  });

  card.querySelector('#fe-name').addEventListener('input', (e) => {
    meta.ten = e.target.value;
  });
  card.querySelector('#fe-w').addEventListener('input', (e) => {
    meta.rong_mm = Math.max(200, Number(e.target.value) || 2400);
    draw();
  });
  card.querySelector('#fe-h').addEventListener('input', (e) => {
    meta.dai_mm = Math.max(200, Number(e.target.value) || 1200);
    draw();
  });
  card.querySelector('#fe-deg').addEventListener('input', (e) => {
    meta.xuat_phat.huong_do = Number(e.target.value) || 0;
    draw();
  });

  card.querySelector('#fe-img-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      imageUrl = String(reader.result);
      loadImg(imageUrl);
    };
    reader.readAsDataURL(file);
  });

  const close = () => backdrop.remove();
  card.querySelector('#fe-close').addEventListener('click', close);
  card.querySelector('#fe-cancel').addEventListener('click', close);
  card.querySelector('#fe-export').addEventListener('click', () => exportFieldJsonFile(meta));
  card.querySelector('#fe-save').addEventListener('click', () => {
    const res = saveCustomField({ meta, imageUrl });
    if (!res.ok) {
      msgEl.textContent = 'Không lưu được (ảnh quá lớn cho bộ nhớ trình duyệt). Hãy chọn ảnh nhỏ hơn hoặc tải về sa-ban.json.';
      return;
    }
    if (onSaved) onSaved(res.field);
    close();
  });

  renderLists();
}
