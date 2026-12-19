# 01. Tổng quan

Web tên **Xưởng STEAM Pascal**, có hai khu dùng chung tài khoản và trang giáo viên: khu drone (tài liệu này và `02`–`04`) và khu robot dò line (`06-robot-do-line.md`). Trang chủ cho chọn khu.

## Mục tiêu khu drone

Học sinh tự học ở nhà, đi hết 4 phòng theo thứ tự. Phòng sau chỉ mở khi xong phòng trước, giống tính năng "Bài học" trên POJ.

| Phòng | Học sinh làm gì | Xong khi |
|---|---|---|
| 1. Phòng linh kiện | Xoay xem từng linh kiện 3D, đọc thẻ thông tin, trả lời câu hỏi | Đúng hết câu hỏi của 8 linh kiện |
| 2. Xưởng lắp ráp | Lắp drone theo 10 bước, nối dây vào đúng chân | Lắp đúng cả 10 bước |
| 3. Bàn kiểm tra | Làm 4 phép thử an toàn khi chưa gắn cánh | Qua cả 4 phép thử |
| 4. Phòng bay | Bay 6 bài từ dễ đến khó | Mỗi bài có điểm, sao 1–3 |

**Điểm khác biệt chính:** drone lắp ở Xưởng được đem sang Phòng bay. Ở chế độ "Lắp tự do", học sinh được phép lắp sai, và drone sẽ hỏng đúng như ngoài đời (bảng ở `02-so-lieu-drone.md`, mục 6). Chế độ "Lắp theo hướng dẫn" thì không cho lắp sai.

Trên mọi trang có dòng nhỏ: *"Bay giỏi trên máy chưa chắc bay được ngoài sân. Luôn tập với thầy trước khi bay thật."*

## Người dùng

| Ai | Dùng gì |
|---|---|
| Học sinh đội drone (THCS) | Laptop hoặc máy bàn ở nhà, Chrome hoặc Edge. Điện thoại chỉ cần xem được Phòng linh kiện |
| Thầy Bằng | Trang giáo viên: tạo tài khoản, xem tiến độ và điểm từng em, xuất CSV |

Máy học sinh có thể yếu: phải chạy được ở 30 khung hình/giây trên laptop văn phòng dùng chip đồ họa tích hợp, có nút "Đồ họa nhẹ".

## Cách điều khiển ở Phòng bay

Ưu tiên theo thứ tự, cả ba cùng dùng một bộ 5 kênh giống tay cầm thật (`02-so-lieu-drone.md`, mục 4):

1. **Bàn phím:** W/S ga, A/D xoay, phím mũi tên tiến lùi trái phải, phím Space là công tắc khóa.
2. **Tay cầm chơi game** (PS, Xbox) qua Gamepad API.
3. **Tay cầm học sinh tự làm**, cắm USB, đọc qua Web Serial (chỉ Chrome/Edge trên máy tính). Không cần sửa code tay cầm.

## Kiến trúc

| Phần | Công nghệ |
|---|---|
| Giao diện | Vite + JavaScript, Three.js cho 3D. Không dùng framework nặng |
| Vật lý bay | Tự viết, bước thời gian cố định, chạy trong trình duyệt |
| Máy chủ | Node.js + Express + SQLite: tài khoản, tiến độ, điểm |
| Nơi chạy | Máy chủ POJ của trường, dưới `https://www.poj.com.vn/drone/` (chờ thầy chốt) |

Tiến độ lưu tạm trong trình duyệt và tự đồng bộ lên máy chủ khi có mạng, để mất mạng vẫn tập được.

**Tài khoản (chờ thầy chốt):** thầy nhập danh sách học sinh bằng file CSV (họ tên, lớp, tên đăng nhập). Máy tạo mật khẩu ban đầu để thầy phát. Học sinh đăng nhập lần đầu thì đổi mật khẩu. Chưa nối với tài khoản POJ ở bản này.

## Lộ trình

| Bản | Mã việc | Cần xong trước | Lý do |
|---|---|---|---|
| 1 | D01–D03 | 4/1/2027 | Buổi 1 trên lớp, để các em tập bay sớm |
| 2 | D04–D07 | 15/2/2027 | Buổi 5 bắt đầu lắp drone thật |
| 3 | D08–D11 | 1/3/2027 | Buổi 7 bắt đầu bay thật |

Chi tiết từng việc ở `05-backlog.md`.

## Tham khảo

| Trang | Học cái gì |
|---|---|
| [Drone Atlas – PolyU AAE Virtual Lab](https://www.polyu.edu.hk/aae/AAEVirtualLab/modules/multirotor-drone/) | Phòng linh kiện: xoay 3D, tách rời từng phần, bấm vào linh kiện hiện thẻ thông tin, làm mờ phần không chọn |
| [PC Anatomy](https://pc-anatomy.com/) | Tháo lắp 3D bằng Three.js, chuyển cảnh mượt giữa toàn bộ và từng phần |
| [Wokwi](https://wokwi.com/) | Xưởng lắp ráp: nối dây vào chân ESP32 bằng cách kéo, dây có màu, báo sai ngay |
| [DroneBlocks Simulator](https://droneblocks.io/2021-11-30-take-your-drone-for-a-virtual-spin-with-the-latest-droneblocks-simulator-update/) | Phòng bay: lưới mặt đất, vệt đường bay, chạy trên máy yếu |
| [propwash](https://github.com/mqnc/propwash) | Mô phỏng bay Three.js có tay cầm game, phím quay lại sau khi rơi, đổi góc camera |
| [Blockly](https://developers.google.com/blockly) | Trình soạn khối kéo thả cho khu robot, giấy phép Apache 2.0 |
