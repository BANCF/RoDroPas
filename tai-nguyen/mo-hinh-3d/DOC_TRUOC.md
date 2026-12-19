# Mô hình 3D

`scene.js` dùng Three.js r170 (`three@0.170.0`), đơn vị mm.

- `drone()` trả về nhóm drone hoàn chỉnh. Mỗi khối có `userData.tag` là mã linh kiện (`khung`, `dong-co`, `canh` (cả cánh A và B), `vong`, `mosfet`, `day`, `mpu6050`, `tang-ap`, `esp32`, `pin`), khớp với `docs/02-so-lieu-drone.md`.
- `ctrl()` trả về tay cầm.
- `prep(d, {explode, hl, hide, ghost})` tách rời, làm nổi một linh kiện, ẩn, hoặc hiện bóng xanh chỗ cần lắp. Dùng để dựng ảnh mẫu.
- `view()` và `shot()` chỉ để dựng ảnh mẫu, không cần dùng.

Được tách thành từng linh kiện riêng, đổi chất liệu, tối ưu cho máy yếu. Đầu drone hướng về phía `-z`.
