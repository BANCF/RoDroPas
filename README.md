# Xưởng STEAM Pascal – bộ giao việc cho Anti

Web để học sinh Trường Tiểu học – THCS Pascal tập ở nhà, gồm hai khu:

- **Khu drone:** học linh kiện → lắp ráp → kiểm tra an toàn → tập bay chiếc mini drone tự chế, cho Ngày hội STEAM (tháng 4/2027).
- **Khu robot dò line:** lập trình khối kéo thả, chạy thử trên sa bàn mô phỏng, cho các đội robot.

Thầy Phạm Văn Bằng duyệt mọi thứ. Anti lập trình. Claude thiết kế và viết tài liệu.

## Đọc theo thứ tự

| File | Nội dung |
|---|---|
| `docs/01-tong-quan.md` | Mục tiêu, người dùng, 4 phòng, kiến trúc, lộ trình |
| `docs/02-so-lieu-drone.md` | Số liệu drone và tay cầm thật: chân nối, vị trí động cơ, khối lượng, luật mở khóa, mô hình bay |
| `docs/03-noi-dung-bai-hoc.md` | Nội dung từng linh kiện, các bước lắp, các bài bay (chờ thầy duyệt) |
| `docs/04-giao-dien.md` | Phong cách và bố cục, kèm ảnh mẫu trong `docs/giao-dien-mau/` |
| `docs/05-backlog.md` | Danh sách việc D01–D16, mỗi việc có tiêu chí nghiệm thu |
| `docs/06-robot-do-line.md` | Khu robot dò line: màn hình, robot, thư viện khối, sa bàn, bài tập |

`tai-nguyen/` chứa mô hình 3D có sẵn, ảnh drone, và code tay cầm để biết định dạng dữ liệu gửi qua USB.

## Quy trình làm việc

1. Mỗi lần chỉ nhận **một mã việc** trong `docs/05-backlog.md`, làm trên nhánh `viec/<Mã>-<ten-ngan>` (ví dụ `viec/D02-phong-bay`).
2. Việc ngoài backlog: chỉ đề xuất, không tự làm.
3. Làm xong: tự chạy thử theo tiêu chí nghiệm thu, ghi vào `HANDOFF-LOG.md` trạng thái **Chờ duyệt**, kèm ảnh chụp màn hình và cách chạy thử.
4. Thầy duyệt rồi mới gộp vào `main`.
5. Ghi mọi việc AI đã làm vào `AI-LOG.md`.

## Quy tắc

- Toàn bộ giao diện bằng **tiếng Việt có dấu**, viết ngắn, dễ hiểu với học sinh lớp 6.
- Không tự viết thêm nội dung bài học hay câu hỏi. Chỗ còn thiếu ghi `TODO-THAY` để thầy viết.
- Số liệu drone lấy từ `docs/02-so-lieu-drone.md`. Không tự đoán. Số nào ghi "ước tính" thì đặt thành hằng số dễ sửa trong một file cấu hình.
- Không dùng mã nguồn, tên, logo, hình ảnh hay giao diện của WhalesBot hoặc phần mềm thương mại khác.
- Không đổi nội dung tài liệu trong `docs/`. Thấy chỗ sai thì ghi vào `HANDOFF-LOG.md` để thầy quyết.
- Máy chủ POJ đang chạy thật: không khởi động lại nginx. Chỉ `nginx -t` rồi `reload` khi thật sự đổi cấu hình.
