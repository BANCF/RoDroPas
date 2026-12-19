# Nhật ký dùng AI

| Ngày | Công cụ | Việc đã làm | Người duyệt |
|---|---|---|---|
| 19/12/2026 | Claude | Soạn tài liệu giao việc `docs/01`–`05`, nội dung bài học nháp, giao diện mẫu, mô hình 3D drone và tay cầm; tài liệu khu robot dò line `docs/06` | Chờ thầy Bằng |
| 19/12/2026 | Antigravity | D01: Khởi tạo Git (push `main` lên `BANCF/RoDroPas`), khung dự án Vite + Three.js, trang chủ 4 phòng, thanh trên cùng, dòng nhắc an toàn, cấu hình `src/config/drone.js` và dữ liệu `src/data/*.json` | Chờ thầy Bằng |
| 19/12/2026 | Antigravity | D02: Phòng bay cơ bản — mô hình 3D `droneModel.js`, cảnh bay `flightScene.js`, vật lý Quad X bước 1/500 s `dronePhysics.js`, điều khiển bàn phím + Gamepad API `inputManager.js`, hộp thoại chỉnh tay cầm, nút Đồ họa nhẹ | Chờ thầy Bằng |
| 19/12/2026 | Antigravity | D03: Bài bay 1–3 và chấm điểm — `missionEngine.js`, vật thể hỗ trợ trực quan 3D (vòng 0,5 m, vùng trụ 1 m, đổi màu 4 cọc góc), HUD chọn bài/kết quả 1–3 sao, lưu điểm cao nhất, kiểm tra tự động logic vật lý + bài bay + pin 3 phút + cảnh báo độ cao | Chờ thầy Bằng |
| 19/12/2026 | Antigravity | D03 (fix WebGL): Retry `WebGLRenderer` với `failIfMajorPerformanceCaveat: false` và thêm bộ vẽ 3D phối cảnh dự phòng `src/three/flightSceneFallback.js` (Canvas 2D) khi trình duyệt không tạo được WebGL context | Chờ thầy Bằng |
| 19/12/2026 | Antigravity | D03 (nâng cấp đồ họa & hướng dẫn bay): Nâng cấp `flightSceneFallback.js` (Painter's Algorithm + Lambert shading + near-plane clipping + mini drone chi tiết sát `Drone_chu_thich.png` và `3d_bay.png`), nâng cấp `flightScene.js` (RoomEnvironment, dải băng vệt bay 3D, bóng mềm), thêm `flightGuideModal.js`, nhãn phím trên 2 ô cần gạt, thanh gợi ý từng bước trực tiếp và phím tắt `H` | Chờ thầy Bằng |
| 19/12/2026 | Antigravity | D03 (chuẩn hóa thi đấu Mode 2 / Enjoy AI): Sửa vector lực đẩy 3D đơn vị, sửa ánh xạ ga tay cầm PS/Xbox khớp `04_TayCam.ino`, thêm ramp phím + expo + Ground Effect + Throttle Expo, thêm chế độ **Thi đấu (AltHold giữ độ cao)** song song **Tự chế (ANGLE thuần)** | Chờ thầy Bằng |
| 19/12/2026 | Antigravity | D12: Khu robot dò line — cài `blockly` (Apache 2.0, renderer `zelos`), cấu hình `src/config/robot.js`, 7 nhóm khối tiếng Việt `src/robot/blocks.js`, sinh mã Python chỉ xem `src/robot/pythonGenerator.js`, phòng lập trình `src/pages/robotRoom.js` lưu/mở `.json` và tự lưu `localStorage` | Chờ thầy Bằng |
