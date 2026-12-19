# 06. Phòng robot dò line

Khu thứ hai của web, độc lập với khu drone. Học sinh lập trình robot dò line bằng khối kéo thả rồi chạy thử trên sa bàn mô phỏng. Dùng để luyện cho các đội robot (FAnRoC) ở nhà.

## Không được sao chép WhalesBot

WhalesBot Scratch là phần mềm có bản quyền. **Không** dùng lại mã nguồn, logo, tên, hình ảnh, biểu tượng hay giao diện của họ. Chỉ làm **cùng chức năng**: thư viện dò line có các khối và tham số tương ứng (bảng ở mục 3) để học sinh chuyển sang robot thật dễ dàng.

Trình soạn khối dùng **Blockly** (giấy phép Apache 2.0) với kiểu hiển thị `zelos`, nhìn giống Scratch. Màu, biểu tượng và tên khối do mình tự đặt.

Trên trang có dòng: *"Chương trình chỉ chạy trong mô phỏng. Muốn chạy robot thật, làm lại bằng phần mềm của robot theo bảng đối chiếu khối."*

## 1. Màn hình

Ảnh mẫu `docs/giao-dien-mau/5-robot-do-line.png`.

| Vùng | Nội dung |
|---|---|
| Trái | Danh mục khối theo màu |
| Giữa | Vùng kéo thả. Tab **Khối** / **Python** (Python chỉ để xem, sinh tự động) |
| Phải trên | Sa bàn nhìn từ trên xuống, robot, vệt đường đi. Nút Chạy, Dừng, Đặt lại, chỉnh tốc độ mô phỏng 0,5× / 1× / 2× |
| Phải dưới | 5 cột giá trị cảm biến xám trực tiếp, đồng hồ, màn hình robot giả lập (dòng chữ khối "Hiển thị" in ra) |

Khối đang chạy được tô sáng để học sinh thấy chương trình chạy đến đâu.

## 2. Robot mô phỏng

Mặc định theo bộ điều khiển có 2 động cơ và cảm biến xám 5 kênh. Mọi số đặt trong `src/config/robot.js` để thầy sửa theo robot thật của đội.

| Thông số | Mặc định |
|---|---|
| Động cơ | Trái cổng A, phải cổng B |
| Khoảng cách 2 bánh | 120 mm (ước tính) |
| Cảm biến xám | 5 kênh, số 1 đến 5 từ trái sang phải, cách nhau 15 mm, đặt trước trục bánh 60 mm (ước tính) |
| Giá trị cảm biến | 0–4095. Trên vạch đen trên 2000, trên nền trắng dưới 400, có nhiễu nhỏ |
| Tốc độ tối đa | 0,4 m/s ở công suất 100 (ước tính) |
| Lệch động cơ | Động cơ phải yếu hơn 3% (chỉnh được). Để học sinh thấy vì sao phải chỉnh công suất từng bên cho robot đi thẳng |
| Cảm biến siêu âm | Phía trước, đo vật cản trên sa bàn, 20–2000 mm |
| Nút trên robot | Một nút ảo dưới sa bàn, dùng cho khối "Chờ nhấn nút" |

## 3. Thư viện khối

### Dò line (màu riêng, nổi nhất)

| Khối | Tham số | Cách mô phỏng |
|---|---|---|
| Khởi tạo dò line | Tốc độ dò line 0–100; công suất động cơ trái, phải 0–100% | Tốc độ thật mỗi bên = tốc độ dò line × công suất bên đó |
| Hiệu chuẩn đen trắng | – | Hiện hướng dẫn: kéo robot lên vạch đen bấm OK, lên nền trắng bấm OK. Đọc giá trị, báo đạt nếu đen trên 2000 và trắng dưới 400 |
| Dò line đến giao lộ | Loại giao lộ: ngã ba hoặc ngã tư · nhánh trái · nhánh phải · nhánh trái (bỏ qua ngã ba) · nhánh phải (bỏ qua ngã ba). Thời gian đi qua giao lộ (ms) | Bám vạch bằng 3 kênh giữa. Gặp giao lộ khi kênh 1 và/hoặc kênh 5 thấy đen, đúng loại đã chọn. Sau đó chạy thẳng thêm đúng thời gian đi qua rồi dừng |
| Dò line theo thời gian | Thời gian (ms) | Bám vạch trong khoảng thời gian đó rồi dừng |
| Rẽ | Trái hoặc phải; tốc độ; dừng khi kênh 2, 3 hoặc 4 gặp vạch đen | Quay tại chỗ (hai bánh ngược chiều) đến khi kênh đã chọn thấy đen |

Bám vạch dùng sai lệch có trọng số của kênh 2, 3, 4 (trái −1, giữa 0, phải +1), chỉnh tốc độ hai bên theo tỉ lệ. Hệ số đặt trong cấu hình.

### Chuyển động

| Khối | Tham số |
|---|---|
| Chạy động cơ theo thời gian | Công suất trái, phải (−100 đến 100); thời gian (ms) |
| Chạy động cơ theo quãng đường | Công suất; quãng đường (mm) |
| Chạy động cơ đến khi cảm biến | Công suất; kênh 1–5; gặp đen hoặc gặp trắng |
| Đặt công suất động cơ | Cổng A hoặc B; công suất |
| Dừng động cơ | – |

### Các nhóm còn lại

| Nhóm | Khối |
|---|---|
| Sự kiện | Khi bấm Chạy · Chờ nhấn nút trên robot |
| Cảm biến | Giá trị kênh xám (1–5) · Kênh n đang thấy đen? · Khoảng cách siêu âm (mm) · Thời gian từ lúc chạy |
| Điều khiển | Chờ (ms) · Lặp lại n lần · Lặp mãi · Lặp đến khi · Nếu – thì · Nếu – thì – nếu không |
| Toán và biến | Số, phép tính, so sánh, và/hoặc/không, tạo biến, đặt biến, tăng biến |
| Hiển thị | Hiện chữ hoặc số lên màn hình robot · Xóa màn hình · Phát tiếng bíp |

Tab Python sinh mã tương ứng (ví dụ `do_line_den_giao_lo("nga_tu", qua_ms=200)`) để học sinh đang học Python trên POJ đối chiếu. Không cần cho sửa Python ở bản này.

## 4. Sa bàn

**Thầy sẽ cập nhật sa bàn sau.** Web phải cho thầy tự thay sa bàn, không phải sửa code.

Mỗi sa bàn là một thư mục `public/sa-ban/<ma-sa-ban>/` gồm:

- `sa-ban.png`: ảnh nhìn thẳng từ trên xuống, vạch đen trên nền sáng.
- `sa-ban.json`:

```json
{
  "ten": "Sa bàn tập 1",
  "rong_mm": 2400,
  "dai_mm": 1200,
  "xuat_phat": { "x_mm": 150, "y_mm": 1050, "huong_do": 0 },
  "diem": [
    { "ten": "Điểm A", "x_mm": 1200, "y_mm": 600, "ban_kinh_mm": 80 }
  ],
  "vat_can": [
    { "x_mm": 1800, "y_mm": 300, "rong_mm": 100, "dai_mm": 100 }
  ]
}
```

Cảm biến xám đọc độ tối của điểm ảnh ngay dưới vị trí từng kênh, đổi sang thang 0–4095.

**Trang giáo viên có mục "Sa bàn":** tải ảnh lên, nhập kích thước thật (mm), bấm lên ảnh để đặt điểm xuất phát và hướng, thêm điểm cần đến, vẽ vật cản, đặt tên rồi lưu. Học sinh chọn sa bàn trong danh sách.

Trong lúc chờ thầy, Anti làm một sa bàn mẫu đơn giản: khung chữ nhật có ngã ba, ngã tư và một đoạn cong. Ghi rõ "Sa bàn mẫu".

## 5. Bài tập và chấm điểm

Thầy tạo bài tập trên một sa bàn: tên, mô tả, danh sách điểm phải đến theo thứ tự, thời gian tối đa. Khi chạy, web tự ghi:

- Các điểm đã đến, đúng thứ tự hay không
- Thời gian hoàn thành
- Có ra khỏi sa bàn hay chạm vật cản không

Kết quả và chương trình lần chạy tốt nhất của mỗi em được lưu lên máy chủ (dùng chung tài khoản ở D07). Trang giáo viên xem được chương trình của từng em.

Chương trình lưu dạng tệp `.json` của Blockly: học sinh tải về và mở lại được, thầy tải được chương trình mẫu cho cả lớp.
