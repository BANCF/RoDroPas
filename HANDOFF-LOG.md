# Nhật ký bàn giao

Mỗi lần xong một mã việc, thêm một dòng.

| Ngày | Mã việc | Nhánh | Trạng thái | Cách chạy thử | Ghi chú, chỗ cần thầy quyết |
|---|---|---|---|---|---|
| 19/12/2026 | D01 | `viec/D01-khung-du-an` | Chờ duyệt | `npm.cmd install && npm.cmd run dev` (mở localhost:5173); `npm.cmd run build` ra `dist/` | Khung Vite + Three.js, trang chủ 4 phòng khóa/mở theo tiến độ, nút "Mở hết (chế độ thầy)", dòng nhắc an toàn mọi trang, `src/config/drone.js` và `src/data/*.json` giữ nguyên văn nháp `03-noi-dung-bai-hoc.md`. **Lưu ý lệch tài liệu:** bảng mục 1 trong `docs/02-so-lieu-drone.md` cộng ra **87 g** (> 80 g), tạm điều chỉnh trong `src/config/drone.js` về **77,5 g** theo xác nhận của thầy (không sửa file `docs/`). |
| 19/12/2026 | D02 | `viec/D02-phong-bay` | Chờ duyệt | Bật "Mở hết (chế độ thầy)" → vào Phòng bay (`#/phong-bay`). Space khóa/mở khóa, W/S ga, A/D xoay, mũi tên tiến/lùi/trái/phải, R đặt lại, C đổi camera, Esc tạm dừng. | Đã chuyển thể mô hình 3D từ `tai-nguyen/mo-hinh-3d/scene.js`, vật lý bước cố định 1/500 s, chế độ ANGLE tự cân bằng nhưng giữ quán tính trôi, luật mở khóa & mất sóng đúng `02-so-lieu-drone.md`, màn chỉnh tay cầm Gamepad API, nút "Đồ họa nhẹ" & bộ đếm FPS. |
| 19/12/2026 | D03 | `viec/D03-bai-bay-1-3` | Chờ duyệt | Chạy `npm.cmd run dev` (nhánh hiện tại gồm đủ D01+D02+D03) → bật "Mở hết (chế độ thầy)" → Phòng bay → chọn Bài 1 / 2 / 3 hoặc Bay tự do. | Đã hoàn thành Bài 1 (Cất & hạ cánh), Bài 2 (Đứng yên trong vòng 1 m đủ 10 s), Bài 3 (Bay ô vuông 3×3 m qua 4 cọc rồi hạ cánh), chấm 1–3 sao, cảnh báo > 1,5 m & hết pin 3 phút, lưu kỷ lục cao nhất vào `localStorage`. Chưa kiểm tra trực quan qua Chrome vì Chrome chưa bật remote debugging; đã kiểm tra build + SSR + unit test logic tự động (PASS). |
