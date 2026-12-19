# 05. Backlog

Làm theo thứ tự. Mỗi mã việc là một nhánh `viec/<Mã>-<ten-ngan>`. Xong thì ghi `HANDOFF-LOG.md` trạng thái **Chờ duyệt**.

## Bản 1 – xong trước 4/1/2027

### D01. Khung dự án và trang chủ
Vite + Three.js, trang chủ có 4 thẻ phòng (khóa/mở theo tiến độ), thanh trên cùng, dòng nhắc an toàn. Tiến độ lưu trong trình duyệt.
- [ ] `npm install && npm run dev` chạy được; `npm run build` ra thư mục tĩnh
- [ ] Giao diện tiếng Việt, đúng phong cách `04-giao-dien.md`
- [ ] Phòng chưa mở hiện ổ khóa và dòng "Xong phòng trước để mở"
- [ ] Tạm có nút "Mở hết (chế độ thầy)" để thầy thử
- [ ] Số liệu drone nằm trong `src/config/drone.js`, nội dung trong `src/data/`

### D02. Phòng bay cơ bản
Mô hình bay theo `02-so-lieu-drone.md` mục 7, luật mở khóa mục 5, bàn phím và tay cầm game.
- [ ] Buông hết cần thì drone tự về thăng bằng nhưng vẫn trôi theo đà
- [ ] Không mở khóa được khi ga chưa về 0 hoặc chưa gạt TẮT rồi BẬT
- [ ] Gạt khóa khi đang bay thì drone rơi
- [ ] Chạy được tay cầm PS hoặc Xbox qua Gamepad API, có màn chỉnh hướng cần
- [ ] Chạy ít nhất 30 khung hình/giây trên laptop chip đồ họa tích hợp ở chế độ "Đồ họa nhẹ"
- [ ] Phím R đặt lại, phím C đổi góc camera

### D03. Bài bay 1–3 và chấm điểm
- [ ] 3 bài đúng yêu cầu ở `03-noi-dung-bai-hoc.md` mục 4, có 1–3 sao
- [ ] Hết giờ pin 3 phút thì nhắc hạ cánh; bay cao hơn 1,5 m thì cảnh báo
- [ ] Lưu điểm cao nhất mỗi bài

## Bản 2 – xong trước 15/2/2027

### D04. Phòng linh kiện
- [ ] Drone 3D xoay, phóng to; nút "Tách rời" cho các linh kiện bung ra
- [ ] Bấm linh kiện thì thẻ thông tin hiện, phần khác mờ đi
- [ ] Câu hỏi đọc từ `src/data/linh-kien.json`, đúng cả 2 câu mới đánh dấu xong
- [ ] Xem được trên điện thoại

### D05. Xưởng lắp ráp (lắp theo hướng dẫn)
- [ ] Đủ 10 bước ở `03-noi-dung-bai-hoc.md` mục 2, kéo thả linh kiện và nối dây vào chân
- [ ] Sai thì báo ngay, nói sai ở đâu, không cho qua bước
- [ ] Thanh cân cộng dồn khối lượng

### D06. Lắp tự do và hậu quả khi bay
- [ ] Chế độ "Lắp tự do" cho phép mọi lỗi ở `02-so-lieu-drone.md` mục 6
- [ ] Drone lắp tự do mang sang Phòng bay, hỏng đúng như bảng
- [ ] Sau khi hỏng có ô giải thích và nút "Quay lại Xưởng" mở đúng bước sai
- [ ] Bàn kiểm tra 4 phép thử (mục 3 nội dung)

### D07. Tài khoản, đồng bộ và trang giáo viên
Node.js + Express + SQLite.
- [ ] Thầy tải lên CSV (họ tên, lớp, tên đăng nhập), máy tạo mật khẩu ban đầu và cho tải danh sách
- [ ] Học sinh đổi mật khẩu lần đầu
- [ ] Tiến độ và điểm đồng bộ lên máy chủ; mất mạng vẫn chơi, có mạng thì tự gửi
- [ ] Trang giáo viên: bảng học sinh, phòng đã xong, điểm từng bài, tổng thời gian tập, xuất CSV
- [ ] Mật khẩu lưu dạng băm, không lưu mật khẩu gốc

## Bản 3 – xong trước 1/3/2027

### D08. Tay cầm tự làm qua USB
- [ ] Nút "Kết nối tay cầm" dùng Web Serial, 115200, đọc định dạng ở `02-so-lieu-drone.md` mục 4
- [ ] Hiện 5 thanh giá trị kênh trực tiếp để học sinh kiểm tra cần gạt
- [ ] Quá 0,4 giây không có dữ liệu thì coi là mất sóng
- [ ] Trình duyệt không hỗ trợ thì báo "Hãy mở bằng Chrome hoặc Edge trên máy tính"

### D09. Bài bay 4–6
- [ ] Gió đổi hướng, cây lá lay theo gió
- [ ] Bài mất sóng và bài kịch bản ngày hội đúng mô tả

### D10. Phòng chỉnh cân bằng
- [ ] Thanh kéo P của Roll/Pitch và Yaw; đồ thị góc nghiêng theo thời gian
- [ ] P quá cao thấy rung nhanh, quá thấp thấy lắc lư chậm
- [ ] Có nút "Về mặc định"

### D11. Đưa lên máy chủ POJ
- [ ] Hướng dẫn cài đặt từng bước trong `docs/trien-khai.md`, chạy dưới `/drone/`
- [ ] Dịch vụ Node tự chạy lại khi máy khởi động lại
- [ ] Chỉ thêm cấu hình nginx, kiểm tra bằng `nginx -t` rồi `reload`; không `restart`
- [ ] Không ảnh hưởng trang POJ đang chạy
- [ ] Có cách sao lưu file SQLite

## Khu robot dò line – theo `06-robot-do-line.md`

Làm sau D01 (dùng chung khung trang) và D07 (dùng chung tài khoản). Ngày cần xong do thầy chốt theo lịch thi.

### D12. Phòng lập trình khối
- [ ] Blockly kiểu `zelos`, đủ các nhóm khối ở mục 3, tên khối tiếng Việt
- [ ] Không có tên, logo, hình ảnh hay mã nguồn của WhalesBot
- [ ] Tab Python sinh mã tương ứng, chỉ xem
- [ ] Lưu và mở lại chương trình dạng `.json`; tự lưu trong trình duyệt

### D13. Robot và sa bàn mô phỏng
- [ ] Robot 2 bánh, 5 kênh xám, siêu âm, số liệu trong `src/config/robot.js`
- [ ] Cảm biến đọc độ tối ảnh sa bàn, thang 0–4095
- [ ] Nút Chạy, Dừng, Đặt lại, tốc độ 0,5× / 1× / 2×; khối đang chạy được tô sáng
- [ ] 5 cột giá trị cảm biến, màn hình robot giả lập, vệt đường đi
- [ ] Có sa bàn mẫu ghi rõ "Sa bàn mẫu"

### D14. Thư viện dò line
- [ ] 5 khối dò line chạy đúng mô tả: khởi tạo, hiệu chuẩn, đến giao lộ (5 loại), theo thời gian, rẽ đến kênh 2/3/4
- [ ] Trên sa bàn mẫu: chương trình mẫu (khởi tạo → đến ngã tư → rẽ phải → đến nhánh trái → rẽ trái → dừng) chạy đúng 10/10 lần
- [ ] Lệch công suất động cơ làm robot đi chệch khi chạy thẳng không dò line

### D15. Trình sửa sa bàn của thầy
- [ ] Tải ảnh, nhập kích thước mm, bấm đặt điểm xuất phát và hướng, thêm điểm, vẽ vật cản, lưu
- [ ] Đổi sa bàn không phải sửa code

### D16. Bài tập, chấm và lưu kết quả
- [ ] Thầy tạo bài tập: sa bàn, các điểm theo thứ tự, thời gian tối đa
- [ ] Tự chấm điểm đến, thời gian, ra khỏi sa bàn, chạm vật cản
- [ ] Lưu kết quả và chương trình tốt nhất lên máy chủ; thầy xem được chương trình của từng em

## Chờ thầy chốt trước khi làm

- [ ] Địa chỉ chạy: `www.poj.com.vn/drone/` hay tên miền khác
- [ ] Tài khoản riêng theo danh sách lớp, hay nối với tài khoản POJ
- [ ] Nội dung `03-noi-dung-bai-hoc.md` đã duyệt
- [ ] Thông số robot thật của các đội (khoảng cách bánh, vị trí cảm biến) cho `src/config/robot.js`
- [ ] Ảnh và kích thước sa bàn thi
- [ ] Ngày cần xong khu robot
