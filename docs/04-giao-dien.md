# 04. Giao diện

Ảnh mẫu ở `docs/giao-dien-mau/`: `1-phong-linh-kien.png`, `2-xuong-lap-rap.png`, `3-phong-bay.png`, `4-trang-giao-vien.png`, `5-robot-do-line.png`. Có kèm `mock.html` để mở xem trên trình duyệt.

Ảnh mẫu thể hiện **bố cục và phong cách**. Số liệu trong ảnh là số mẫu.

## Phong cách

| Mục | Quy định |
|---|---|
| Nền | Xám rất nhạt `#f4f5f7`, thẻ trắng bo góc 14 px, viền mảnh `#e3e6ea` |
| Chữ | Be Vietnam Pro (Google Fonts) hoặc Inter. Tiêu đề đậm, chữ nội dung 14–15 px |
| Màu chính | Cam `#ee6a24` (giống vòng bảo vệ phía trước drone): bước đang làm, nút chính |
| Màu phụ | Xanh dương `#1f6fe0` cho cánh A và mục đang chọn; cam nhạt `#ff7a1f` cho cánh B |
| Trạng thái | Xanh lá `#1f9d55` đúng hoặc đã xong; đỏ `#d63b30` sai hoặc nguy hiểm |
| Biểu tượng | Đơn giản, không dùng ảnh minh họa hoạt hình |

Không dùng gradient sặc sỡ, bóng đổ nặng. Chữ trên nền 3D đặt trong thẻ trắng mờ để dễ đọc.

## Bố cục

**Thanh trên cùng** (mọi trang học sinh): tên "Xưởng STEAM Pascal", 4 phòng đánh số 1–4 (xong: dấu tích xanh, đang học: nền cam nhạt, chưa mở: mờ kèm ổ khóa), tên học sinh.

| Trang | Trái | Giữa | Phải |
|---|---|---|---|
| Phòng linh kiện | Danh sách 8 linh kiện, thanh tiến độ | Mô hình 3D, nút Toàn bộ / Tách rời / Tự xoay | Thẻ thông tin và câu hỏi |
| Xưởng lắp ráp | Khay linh kiện kéo thả, chuyển Theo hướng dẫn / Lắp tự do | Mô hình 3D, chỗ cần lắp hiện màu xanh mờ, báo lỗi ở góc | Bàn cân, danh sách bước |
| Phòng bay | Toàn màn hình 3D. Góc trên trái: bài đang làm, các cọc, thời gian, sao. Góc trên phải: pin, nguồn điều khiển. Góc dưới trái: KHÓA/MỞ KHÓA thật to, độ cao, tốc độ. Giữa dưới: hai ô cần gạt. Góc dưới phải: phím tắt | | |
| Trang giáo viên | 4 số tổng, bảng học sinh, nút Nhập CSV và Xuất CSV | | |

Trạng thái khóa trong Phòng bay: **KHÓA** nền xám, **ĐÃ MỞ KHÓA** nền xanh lá, **MẤT SÓNG** nền đỏ nhấp nháy.

Màn hình nhỏ hơn 1024 px: Phòng linh kiện xếp dọc (3D trên, thẻ dưới). Xưởng và Phòng bay hiện thông báo "Hãy dùng máy tính để lắp ráp và tập bay".
