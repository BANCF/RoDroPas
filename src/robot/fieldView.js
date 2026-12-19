/**
 * Vẽ sa bàn, robot 2 bánh, vệt đường đi, điểm cần đến, vật cản và 5 chấm cảm biến xám lên <canvas>.
 * Hỗ trợ kéo thả robot trực tiếp bằng chuột (để thử nghiệm hoặc hiệu chuẩn đen trắng).
 */
import { ROBOT_CONFIG } from '../config/robot.js';

export function createFieldView(canvas, sim, { onPoseDragged } = {}) {
  const ctx = canvas.getContext('2d');
  let img = null;
  let dragging = false;

  function loadFieldImage(src) {
    return new Promise((resolve, reject) => {
      const nextImg = new Image();
      nextImg.crossOrigin = 'anonymous';
      nextImg.onload = () => {
        img = nextImg;
        // Đọc pixel buffer phục vụ cảm biến xám 0–4095
        const off = document.createElement('canvas');
        off.width = nextImg.naturalWidth;
        off.height = nextImg.naturalHeight;
        const octx = off.getContext('2d');
        octx.drawImage(nextImg, 0, 0);
        const imgData = octx.getImageData(0, 0, off.width, off.height);
        resolve({
          width: imgData.width,
          height: imgData.height,
          data: imgData.data,
          channels: 4,
        });
      };
      nextImg.onerror = () => reject(new Error('Không tải được ảnh sa bàn'));
      nextImg.src = src;
    });
  }

  function pointerToMm(e) {
    const meta = sim.getMeta();
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * meta.rong_mm;
    const y = ((e.clientY - rect.top) / rect.height) * meta.dai_mm;
    return { x, y };
  }

  function onPointerDown(e) {
    const meta = sim.getMeta();
    if (!meta) return;
    const pt = pointerToMm(e);
    const st = sim.state;
    if (Math.hypot(pt.x - st.xMm, pt.y - st.yMm) <= 130) {
      dragging = true;
      canvas.setPointerCapture?.(e.pointerId);
    }
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const meta = sim.getMeta();
    const pt = pointerToMm(e);
    const cx = Math.max(0, Math.min(meta.rong_mm, pt.x));
    const cy = Math.max(0, Math.min(meta.dai_mm, pt.y));
    sim.setPose(cx, cy, sim.state.headingRad);
    if (onPoseDragged) onPoseDragged(cx, cy);
    draw();
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  function draw() {
    const meta = sim.getMeta();
    if (!meta) return;
    const W = canvas.width;
    const H = canvas.height;
    const sx = W / meta.rong_mm;
    const sy = H / meta.dai_mm;

    ctx.clearRect(0, 0, W, H);
    if (img) {
      ctx.drawImage(img, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#fbfaf6';
      ctx.fillRect(0, 0, W, H);
    }

    // Vùng xuất phát
    const sp = meta.xuat_phat;
    if (sp) {
      ctx.save();
      ctx.strokeStyle = '#1f9d55';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect((sp.x_mm - 95) * sx, (sp.y_mm - 85) * sy, 190 * sx, 170 * sy);
      ctx.setLineDash([]);
      ctx.fillStyle = '#1f9d55';
      ctx.font = 'bold 20px "Be Vietnam Pro", Inter, sans-serif';
      ctx.fillText('XUẤT PHÁT', (sp.x_mm - 90) * sx, (sp.y_mm + 112) * sy);
      ctx.restore();
    }

    // Vật cản
    for (const o of meta.vat_can || []) {
      ctx.fillStyle = '#c9ced6';
      ctx.strokeStyle = '#7c8794';
      ctx.lineWidth = 3;
      ctx.fillRect(o.x_mm * sx, o.y_mm * sy, o.rong_mm * sx, o.dai_mm * sy);
      ctx.strokeRect(o.x_mm * sx, o.y_mm * sy, o.rong_mm * sx, o.dai_mm * sy);
    }

    // Các điểm cần đến
    const st = sim.state;
    for (const pt of meta.diem || []) {
      const done = st.reachedPoints.includes(pt.ten);
      const r = (pt.ban_kinh_mm || 80) * sx;
      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x_mm * sx, pt.y_mm * sy, r, 0, Math.PI * 2);
      ctx.fillStyle = done ? 'rgba(31,157,85,0.22)' : 'rgba(238,106,36,0.14)';
      ctx.fill();
      ctx.strokeStyle = done ? '#1f9d55' : '#ee6a24';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = done ? '#1f9d55' : '#ee6a24';
      ctx.font = 'bold 22px "Be Vietnam Pro", Inter, sans-serif';
      ctx.fillText(done ? `${pt.ten} ✓` : pt.ten, (pt.x_mm + 60) * sx, (pt.y_mm - 56) * sy);
      ctx.restore();
    }

    // Vệt đường đi
    if (st.trail.length > 1) {
      ctx.save();
      ctx.beginPath();
      st.trail.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p[0] * sx, p[1] * sy);
        else ctx.lineTo(p[0] * sx, p[1] * sy);
      });
      ctx.strokeStyle = 'rgba(31, 155, 255, 0.7)';
      ctx.lineWidth = 8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Robot 2 bánh
    ctx.save();
    ctx.translate(st.xMm * sx, st.yMm * sy);
    ctx.rotate(st.headingRad);

    // Thanh cảm biến phía trước (+x trong hệ cục bộ robot)
    const fwdPx = ROBOT_CONFIG.sensorForwardMm * sx;
    ctx.fillStyle = '#232a32';
    ctx.fillRect(fwdPx - 7, -40 * sy, 14, 80 * sy);

    // 2 bánh xe trái/phải
    ctx.fillStyle = '#47515c';
    ctx.fillRect(-35 * sx, -70 * sy, 70 * sx, 22 * sy);
    ctx.fillRect(-35 * sx, 48 * sy, 70 * sx, 22 * sy);

    // Thân robot
    ctx.fillStyle = '#2b3640';
    ctx.beginPath();
    ctx.roundRect(-64 * sx, -52 * sy, 128 * sx, 104 * sy, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mũi tên hướng đầu (+x)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(30 * sx, 0);
    ctx.lineTo(-10 * sx, -18 * sy);
    ctx.lineTo(-10 * sx, 18 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 5 chấm cảm biến xám trực tiếp trên ảnh
    const thr = sim.getThreshold();
    for (let i = 0; i < ROBOT_CONFIG.sensorCount; i += 1) {
      const p = sim.getSensorWorldPos(i);
      const isBlack = st.sensors[i] >= thr;
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x * sx, p.y * sy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isBlack ? '#ff5722' : '#ffd54a';
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  function destroy() {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerUp);
  }

  return {
    loadFieldImage,
    draw,
    destroy,
  };
}
