export function renderComingSoonPage({ badge, title, desc, items }) {
  const wrap = document.createElement('main');
  wrap.className = 'page-wrap';
  wrap.innerHTML = `
    <section class="card placeholder-box">
      <span class="badge or">${badge}</span>
      <h1>${title}</h1>
      <p>${desc}</p>
      <ul class="placeholder-list">
        ${items.map((item) => `<li>${item}</li>`).join('')}
      </ul>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <a href="#/" class="btn g">← Về trang chủ</a>
        <a href="#/phong-bay" class="btn o">Sang Phòng bay (nếu đã mở)</a>
      </div>
    </section>
  `;
  return wrap;
}
