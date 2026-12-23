# Ngôi nhà ánh sáng 3D

Trang three.js (r160, tải từ jsDelivr) dựng ngôi nhà mô hình STEAM: bản vẽ bìa trắng và bản trải nghiệm biệt thự, kèm VR qua camera. Giao diện tiếng Việt. Deploy: GitHub Pages, nhánh main, thư mục gốc.

## Sửa ở đâu
- `src/page.html`: HTML, CSS, bản vẽ (kích thước ở đầu phần KÍCH THƯỚC), camera, thao tác tay, gyro, VR (đối tượng `AR`), vòng lặp `step`.
- `src/villa.js`: bản trải nghiệm, sóng chuyển đổi (`WV`, `wave()`, `setReal()`).
- `src/tv.js`: tivi, dashboard, danh sách video (`VIDS`).
- `src/tracker.js`: `FloorTracker`, bám sàn bằng camera + gyro.
- `monitor.html`: dashboard, nhúng trong tivi qua iframe, nối với nhà bằng postMessage (`eco: "house"` và `eco: "state"`).
- `src/tex/`: vân cửa, cửa chớp, TV cắt từ video thật.
- KHÔNG sửa `index.html` ở gốc: chạy `python3 build.py` để ghép lại từ `src/`.

## Điều cần nhớ
- 1 đơn vị nhà = 0,65 m ở cỡ thật. Gốc toạ độ giữa nhà, z+ là mặt tiền, sàn tầng 1 y=0, sàn tầng 2 y=F2=4,8, sân y=-0,55.
- Bản vẽ ở layer 1, villa ở layer 2, chung ở layer 0. Va chạm và chạm cửa vẫn dùng lưới của bản vẽ kể cả khi đang ở villa.
- Hoạ tiết nền VR và phép tính vị trí PHẢI dùng chung một khung hình (canvas `AR.bg`). Tách ra là rung.
- Máy chính để thử: Vivo X200 Pro nội địa, Android 15, không có Google Play Services nên không có ARCore/WebXR AR. Vì vậy mới có `FloorTracker`.
- Ngẩng lên thì `tracker.lock` bật: giữ nguyên vị trí, chỉ xoay theo gyro.
- `requestPermission` của iOS phải gọi ngay trong lúc bấm.
- YouTube: iframe duy nhất trong `#tvPlayer`, KHÔNG chuyển chỗ trong DOM (sẽ tải lại video). Thoát bảng tivi thì `tvPlace()` ép nó vào màn tivi, nằm dưới canvas trong suốt (`alpha:true` + mesh `hole`).
- Số liệu trên tivi là giả lập (DEMO). Trang https không gọi được ESP32 chạy http.
- Trong Claude: không nhúng được YouTube và ảnh thu nhỏ. Các nhánh `inClaude` / `isFile` xử lý chuyện này.

## Thử bám sàn không cần điện thoại
Chạy trong `test/`: `node gen2.js walk walk 60` tạo video giả lập, rồi `node replay.js ../src/tracker.js new walk`. Kịch bản ngẩng lên: `node gen3.js up up 60`. Xem cột "cam lệch" và "nghiêng".

## Thử trên máy thật
Cần https cho camera và gyro. Cách nhanh: cắm USB, `adb reverse tcp:8000 tcp:8000`, `python3 -m http.server`, mở `http://localhost:8000` trên Chrome điện thoại (localhost được coi là an toàn), rồi xem log ở `chrome://inspect`.
