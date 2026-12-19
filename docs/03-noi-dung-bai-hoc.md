# 03. Nội dung bài học

**Trạng thái: bản nháp Claude soạn từ tài liệu hướng dẫn chế tạo, chờ thầy Bằng duyệt.** Anti đưa nguyên văn vào file dữ liệu `src/data/*.json` để thầy sửa sau mà không phải động vào code. Không tự viết thêm.

## 1. Phòng linh kiện

Mỗi linh kiện là một thẻ: tên, vai trò, thông số, nối vào đâu, lưu ý. Bấm linh kiện trên mô hình 3D thì thẻ hiện ra, phần còn lại làm mờ. Mỗi linh kiện có 2 câu hỏi trắc nghiệm, đúng cả 2 mới đánh dấu xong.

| Mã | Vai trò | Thông số | Nối vào | Lưu ý |
|---|---|---|---|---|
| `esp32` | Bộ não: nhận sóng tay cầm, tính toán, điều khiển 4 động cơ | Có WiFi, chạy 240 MHz | Nhận 5 V từ mạch tăng áp | Tay cầm cũng dùng một chiếc ESP32 |
| `mpu6050` | Cảm nhận drone đang nghiêng thế nào | Đo gia tốc và tốc độ xoay 3 trục | SDA chân 21, SCL chân 22, nguồn 3V3 | Đặt giữa khung, đúng hướng mũi tên |
| `dong-co` | Quay cánh tạo lực nâng | Động cơ 8520, 3,7 V | 2 dây vào mạch MOSFET | 2 cái quay thuận, 2 cái quay ngược |
| `canh-a` / `canh-b` | Đẩy gió xuống để nâng drone | Dài 65 mm | Gắn lên trục động cơ | A cho động cơ quay thuận, B cho động cơ quay ngược |
| `mosfet` | Công tắc điện tử: ESP32 bật tắt rất nhanh để chỉnh tốc độ động cơ | AO3400A, diode SS14, điện trở 10 kΩ | Chân G vào ESP32 | Diode bảo vệ MOSFET. Điện trở giữ động cơ tắt khi mới bật |
| `tang-ap` | Đổi 3,7 V của pin thành 5 V cho ESP32 | Từ 1 A, kèm tụ 470 µF | Pin vào, 5 V ra ESP32 | Thiếu tụ thì ESP32 dễ tự khởi động lại khi tăng ga |
| `pin` | Cấp điện cho cả drone | LiPo 3,7 V 850 mAh | Mạch tăng áp và 4 mạch MOSFET | Pin phồng thì bỏ. Thầy giữ và sạc pin |
| `khung` | Giữ mọi thứ, có vòng bảo vệ cánh | Chữ X, 110 mm, in 3D | – | Vòng màu cam ở phía trước để biết đầu drone |

Câu hỏi (mỗi linh kiện 2 câu; đánh dấu * là đáp án đúng):

| Linh kiện | Câu hỏi | Lựa chọn |
|---|---|---|
| `esp32` | Bộ phận nào nhận sóng từ tay cầm? | *ESP32 · MPU6050 · Pin · Động cơ |
| `esp32` | ESP32 trên drone lấy điện từ đâu? | Thẳng từ pin · *Mạch tăng áp 5 V · Từ tay cầm · Từ động cơ |
| `mpu6050` | Thiếu MPU6050 thì drone bị gì? | Không nhận sóng · *Không biết mình đang nghiêng để tự cân bằng · Không quay được cánh · Hết pin nhanh |
| `mpu6050` | Chân SDA của MPU6050 nối vào chân nào của ESP32? | *21 · 22 · 25 · 34 |
| `dong-co` | Vì sao cần 2 động cơ quay thuận và 2 quay ngược? | Cho đẹp · *Để thân drone không tự xoay tròn · Để bay nhanh hơn · Để tiết kiệm pin |
| `dong-co` | Động cơ quay sai chiều thì sửa thế nào? | Thay động cơ · *Đổi 2 dây của nó cho nhau · Đổi cánh · Nạp lại code |
| `canh` | Cánh lắp đúng thì gió thổi về đâu? | Lên trời · *Xuống đất · Sang ngang · Không có gió |
| `canh` | Động cơ trước trái quay thuận chiều kim đồng hồ dùng cánh nào? | *A · B · Loại nào cũng được · Không cần cánh |
| `mosfet` | Mạch MOSFET làm gì? | Đo độ nghiêng · *Bật tắt động cơ theo lệnh ESP32 · Tăng điện áp · Phát sóng |
| `mosfet` | Diode SS14 mắc thế nào với động cơ? | Nối tiếp · *Song song, vạch trắng về pin dương · Không cần diode · Nối vào ESP32 |
| `tang-ap` | Vì sao cần mạch tăng áp? | *ESP32 cần 5 V, pin chỉ có 3,7 V · Để động cơ mạnh hơn · Để sạc pin · Để phát sóng xa |
| `tang-ap` | Tụ 470 µF giúp gì? | Tăng tốc độ · *Giữ điện ổn định để ESP32 không tự khởi động lại · Làm nhẹ drone · Không giúp gì |
| `pin` | Pin bị phồng thì làm gì? | Vẫn dùng · Sạc lại cho đầy · *Bỏ, không sạc, báo thầy · Ấn cho xẹp |
| `pin` | Ai giữ và sạc pin? | Học sinh tự mang về · *Thầy · Ai cũng được · Không cần sạc |
| `khung` | Drone nặng hơn bao nhiêu thì không nhấc lên được? | 40 g · *80 g · 200 g · 1 kg |
| `khung` | Vòng bảo vệ màu cam cho biết gì? | Pin đầy · *Đầu drone · Động cơ hỏng · Đang khóa |

## 2. Xưởng lắp ráp

Linh kiện nằm ở khay bên trái. Học sinh kéo vào chỗ đang sáng trên khung. Mỗi bước có 1 câu hướng dẫn và nút "Gợi ý".

| Bước | Việc | Cách kiểm tra |
|---|---|---|
| 1 | Đặt khung, xác định đầu drone | Bấm vào phía trước của khung |
| 2 | Lắp 4 động cơ vào 4 góc | Chọn đúng động cơ thuận/ngược cho từng góc |
| 3 | Gắn 4 mạch MOSFET lên 4 tay đòn | Kéo vào ô |
| 4 | Nối 2 dây mỗi động cơ vào mạch MOSFET | Nối dây bằng cách kéo |
| 5 | Lắp ESP32 lên giữa khung | Đầu USB hướng ra sau |
| 6 | Nối chân G của 4 mạch MOSFET vào chân 27, 25, 4, 12 | Kéo dây vào đúng chân |
| 7 | Gắn MPU6050 dưới ESP32, nối SDA 21, SCL 22, 3V3, GND | Hướng mũi tên trùng đầu drone |
| 8 | Lắp mạch tăng áp và tụ 470 µF, nối 5 V vào VIN | Kéo dây |
| 9 | Buộc pin dưới bụng, chính giữa | Đặt trùng tâm |
| 10 | Gắn 4 cánh và 4 vòng bảo vệ | Đúng cánh A/B cho từng động cơ |

Thanh cân ở góc màn hình cộng dần khối lượng sau mỗi bước, đổi màu đỏ khi quá 80 g.

## 3. Bàn kiểm tra (chưa gắn cánh)

Drone hiện **không có cánh**. Đúng cả 4 thì mới mở Phòng bay.

| Phép thử | Học sinh làm | Phải thấy |
|---|---|---|
| 1 | Bật tay cầm khi công tắc khóa đang BẬT | Động cơ không quay |
| 2 | Đẩy ga lên rồi mới bật công tắc khóa | Động cơ không quay |
| 3 | Mở khóa đúng cách, cho động cơ quay, gạt công tắc sang TẮT | Dừng ngay |
| 4 | Cho động cơ quay, bấm "Tắt tay cầm" | Dừng trong khoảng nửa giây |

## 4. Phòng bay

Sân cỏ có lưới 1 m, ô 3 × 3 m vẽ trên đất, cây bên rìa. Có vệt đường bay mờ dần. Camera theo sau drone, phím C đổi sang nhìn từ chỗ người lái đứng (giống ngoài sân thật). Phím R đặt lại drone.

| Bài | Yêu cầu | 3 sao khi |
|---|---|---|
| 1. Cất và hạ cánh | Bay lên trên 0,5 m rồi hạ cánh nhẹ | Hạ cánh chậm hơn 0,5 m/s |
| 2. Đứng yên | Giữ trong vòng tròn 1 m, cao 0,5–1,5 m, đủ 10 giây | Không ra khỏi vòng lần nào |
| 3. Bay ô vuông | Bay qua 4 góc của ô 3 × 3 m theo thứ tự rồi hạ cánh | Dưới 60 giây, không chạm đất |
| 4. Có gió | Như bài 2, gió 1–3 m/s đổi hướng | Không ra khỏi vòng |
| 5. Mất sóng | Đang bay thì máy tự cắt sóng: học sinh trả lời drone sẽ làm gì | Trả lời đúng: động cơ dừng, drone rơi |
| 6. Kịch bản ngày hội | Cất cánh, đứng yên, bay một vòng ô 3 × 3 m, hạ cánh, trong 3 phút pin | Xong dưới 2 phút, không chạm đất |

Luôn hiện độ cao, thời gian pin còn lại, trạng thái **KHÓA/MỞ** to và rõ. Bay cao hơn 1,5 m thì nhắc "Quá cao, hạ xuống" (quy định an toàn của đội).
