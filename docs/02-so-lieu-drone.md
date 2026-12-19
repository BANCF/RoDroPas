# 02. Số liệu drone và tay cầm

Lấy từ thiết kế thật mà học sinh đang làm. Số ghi **ước tính** thì đặt trong `src/config/drone.js` để thầy sửa khi có số cân và đo thật.

## 1. Linh kiện và khối lượng

| Mã | Linh kiện | Số lượng | Khối lượng (g) |
|---|---|---|---|
| `khung` | Khung chữ X in 3D, 2 động cơ chéo nhau cách 110 mm | 1 | 15 (ước tính) |
| `dong-co` | Động cơ 8520, 3,7 V | 4 | 5 mỗi cái (ước tính) |
| `canh-a` | Cánh 65 mm loại A, quay thuận chiều kim đồng hồ | 2 | 0,5 mỗi cái (ước tính) |
| `canh-b` | Cánh 65 mm loại B, quay ngược chiều kim đồng hồ | 2 | 0,5 mỗi cái (ước tính) |
| `esp32` | ESP32 DevKit V1, 30 chân | 1 | 10 (ước tính) |
| `mpu6050` | Cảm biến nghiêng MPU6050 (GY-521) | 1 | 2 (ước tính) |
| `mosfet` | Mạch MOSFET AO3400A + diode SS14 + điện trở 10 kΩ | 4 | 1 mỗi mạch (ước tính) |
| `tang-ap` | Mạch tăng áp 3,7 V lên 5 V, kèm tụ 470 µF | 1 | 3 (ước tính) |
| `pin` | Pin LiPo 3,7 V 850 mAh 25C | 1 | 20 (ước tính) |
| `vong` | Vòng bảo vệ cánh (2 vòng trước màu cam) | 4 | 2 mỗi vòng (ước tính) |
| `day` | Dây nối | – | 3 (ước tính) |

Tổng khoảng 80 g. **Quá 80 g thì drone không nhấc lên được** trong mô phỏng.

## 2. Vị trí và chiều quay động cơ

Nhìn từ trên xuống, đầu drone hướng lên trên.

| Động cơ | Vị trí | Chân ESP32 | Chiều quay | Cánh |
|---|---|---|---|---|
| 1 | Sau phải | 27 | Thuận chiều kim đồng hồ | A |
| 2 | Trước phải | 25 | Ngược chiều kim đồng hồ | B |
| 3 | Sau trái | 4 | Ngược chiều kim đồng hồ | B |
| 4 | Trước trái | 12 | Thuận chiều kim đồng hồ | A |

Hai động cơ chéo nhau quay cùng chiều. Cánh lắp đúng thì gió thổi xuống đất.

## 3. Nối dây

| Bộ phận | Nối vào |
|---|---|
| Pin LiPo | Mạch tăng áp và 4 mạch MOSFET |
| Đầu ra 5 V của mạch tăng áp | VIN và GND của ESP32 |
| MPU6050: VCC, GND | 3V3, GND |
| MPU6050: SDA, SCL | Chân 21, 22 |
| Mạch MOSFET 1–4: chân G | Chân 27, 25, 4, 12 |
| Mỗi động cơ | 2 dây vào mạch MOSFET của nó |
| Diode SS14 | Song song với động cơ, vạch trắng hướng về pin dương |

## 4. Tay cầm

| Bộ phận | Chân ESP32 | Kênh | Ý nghĩa |
|---|---|---|---|
| Cần phải, trái/phải | 33 | 0 – Ngang | 1000 trái hết, 1500 giữa, 2000 phải hết |
| Cần phải, lên/xuống | 32 | 1 – Dọc | 1000 lùi hết, 2000 tiến hết |
| Cần trái, lên/xuống | 34 | 2 – Ga | 1000 không ga. Buông tay là về 1000. Tối đa 1800 khi mới tập |
| Cần trái, trái/phải | 35 | 3 – Xoay | 1000 xoay trái hết, 2000 xoay phải hết |
| Công tắc khóa | 25 | 4 – Khóa | 1000 khóa, 2000 cho phép quay |

### Dữ liệu tay cầm gửi qua USB

Code `tai-nguyen/code-tay-cam/04_TayCam.ino`, tốc độ 115200, khoảng 50 dòng mỗi giây:

```
Ngang 1500  Doc 1500  Ga 1000  Xoay 1500  Khoa 1000
```

Có thể gặp dòng lỗi khi cần gạt không ở giữa lúc bật tay cầm:

```
LOI: can gat khong o giua luc bat may. Kiem tra day roi bat lai.
```

Web gặp dòng lỗi thì hiện: "Tay cầm báo cần gạt không ở giữa. Rút ra, không chạm cần, cắm lại."
Quá 0,4 giây không có dòng mới thì coi như **mất sóng**.

## 5. Luật mở khóa và mất sóng

Giống tay cầm và phần mềm bay ESP-FC thật:

1. Lúc bật, cả 4 cần phải ở giữa. Nếu không thì tay cầm luôn gửi Khóa = 1000.
2. Phải gạt công tắc về TẮT ít nhất một lần rồi gạt BẬT mới mở khóa được.
3. Chỉ mở khóa khi ga đang ở 1000.
4. Đang bay mà gạt TẮT thì động cơ dừng ngay, drone rơi.
5. Mất sóng 0,4 giây thì động cơ dừng, drone rơi.
6. Chế độ ANGLE luôn bật: buông cần ngang và dọc thì drone tự về thăng bằng, **nhưng không tự giữ vị trí**. Drone vẫn trôi theo đà và gió, người lái phải tự bù.

## 6. Lắp sai ở Xưởng thì bay ra sao

| Lắp sai | Khi tăng ga |
|---|---|
| Cánh A gắn vào động cơ quay ngược (hoặc ngược lại) | Động cơ đó đẩy gió lên, drone lật ngay về góc đó |
| Hai động cơ đổi chỗ cho nhau | Drone lật ngay khi nhấc lên |
| Động cơ quay sai chiều (đảo dây) | Như cánh lắp nhầm: lật ngay |
| Cảm biến xoay sai hướng | Drone nghiêng một chút rồi càng sửa càng nghiêng, lật |
| Pin lệch về một phía | Drone luôn trôi về phía pin |
| Tổng quá 80 g | Ga tối đa vẫn không nhấc lên được |
| Thiếu tụ 470 µF | Tăng ga mạnh thì ESP32 tự khởi động lại: động cơ dừng 1 giây rồi drone rơi |
| Diode lắp ngược | Chập: báo "Mạch bị chập, rút pin ngay", không cho bay |
| Thiếu điện trở 10 kΩ | Một động cơ tự quay khi vừa cắm pin dù đang khóa |

Sau mỗi lần hỏng, hiện ô giải thích ngắn: hỏng vì đâu và quay lại Xưởng sửa ở bước nào.

## 7. Mô hình bay

Không cần chính xác như phần mềm chuyên nghiệp, chỉ cần **cảm giác giống thật** và **lỗi lắp ráp gây đúng hậu quả**.

| Đại lượng | Giá trị | Ghi chú |
|---|---|---|
| Lực đẩy tối đa mỗi động cơ | 35 g (ước tính) | Tổng khoảng 140 g, gấp đôi khối lượng drone |
| Độ trễ động cơ | 0,03 s (ước tính) | Động cơ không đổi tốc độ tức thì |
| Góc nghiêng tối đa | 55° | Mặc định chế độ ANGLE của Betaflight |
| Tốc độ xoay tối đa | 200°/s (ước tính) | |
| Thời gian bay mỗi lượt | 3 phút | Theo quy định an toàn của đội; hết giờ thì nhắc hạ cánh |
| Va chạm | Chạm đất nhanh hơn 2 m/s, hoặc nghiêng quá 80° sát đất | Tính là rơi |

Cách tính, viết sao cho dễ đọc:

1. Bước thời gian cố định 1/500 giây, tách khỏi tốc độ vẽ hình.
2. Cần ngang, dọc → góc nghiêng mong muốn. Bộ điều khiển PID đưa góc thật về góc mong muốn.
3. Cần xoay → tốc độ xoay mong muốn.
4. Trộn 4 động cơ kiểu Quad X theo bảng ở mục 2. Mỗi động cơ cho lực đẩy và mô-men xoay ngược với chiều quay.
5. Cộng trọng lực, lực cản không khí, gió.
6. Ở Phòng chỉnh cân bằng (D10), cho kéo P của Roll và Pitch để thấy rung khi P quá cao, lắc lư chậm khi P quá thấp.

## 8. Mô hình 3D có sẵn

`tai-nguyen/mo-hinh-3d/scene.js` (Three.js r170) có hàm `drone()` và `ctrl()` dựng drone và tay cầm theo đúng thiết kế, đơn vị mm. Được dùng lại, tách thành từng linh kiện riêng để lắp ráp. Ảnh kết quả ở `tai-nguyen/anh/`.
