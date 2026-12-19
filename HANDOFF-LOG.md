# Nhật ký bàn giao

Mỗi lần xong một mã việc, thêm một dòng.

| Ngày | Mã việc | Nhánh | Trạng thái | Cách chạy thử | Ghi chú, chỗ cần thầy quyết |
|---|---|---|---|---|---|
| 19/12/2026 | D01 | `viec/D01-khung-du-an` | Chờ duyệt | `npm.cmd install && npm.cmd run dev` (mở localhost:5173); `npm.cmd run build` ra `dist/` | Khung Vite + Three.js, trang chủ 4 phòng khóa/mở theo tiến độ, nút "Mở hết (chế độ thầy)", dòng nhắc an toàn mọi trang, `src/config/drone.js` và `src/data/*.json` giữ nguyên văn nháp `03-noi-dung-bai-hoc.md`. **Lưu ý lệch tài liệu:** bảng mục 1 trong `docs/02-so-lieu-drone.md` cộng ra **87 g** (> 80 g), tạm điều chỉnh trong `src/config/drone.js` về **77,5 g** theo xác nhận của thầy (không sửa file `docs/`). |
