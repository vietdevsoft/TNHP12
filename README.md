# GDQP&AN — Website ôn tập Học phần 1 & 2

Website tĩnh dùng **HTML5, CSS3, JavaScript thuần**, hoàn toàn không cần framework, backend, API hoặc cơ sở dữ liệu. Không tải font hoặc tài nguyên từ mạng.

## 1. Sử dụng nhanh
1. Giải nén tệp ZIP, giữ nguyên cấu trúc thư mục.
2. Mở `gdqp-quiz/index.html` bằng Chrome, Edge, Firefox hoặc trình duyệt hiện đại.
3. Chọn Học phần 1, Học phần 2 hoặc tất cả. Chọn một, nhiều hoặc toàn bộ bài.
4. Chọn tùy chọn xáo trộn và bấm **Bắt đầu ôn tập**.
5. Trả lời đúng: hiển thị xanh và tự chuyển câu sau 900 ms. Trả lời sai: hiển thị đỏ, đánh dấu xanh đáp án đúng và chờ bấm **Câu tiếp theo**. Không thể đổi đáp án đã chọn.
6. Xem kết quả, luyện lại câu sai, làm lại toàn bộ hoặc chuyển bài khác.

Có thể dùng phím A, B, C, D để trả lời; chức năng này sử dụng ký hiệu gốc của phương án. Khi xáo trộn phương án, thứ tự hiển thị thay đổi nhưng ký hiệu gốc không thay đổi để giữ nguyên ý nghĩa của những phương án như “A, B, C đều đúng”.

## 2. Dữ liệu và cách tính kết quả

| Học phần | Bài học | Tổng số câu | Có đáp án đánh dấu | Chưa đánh dấu |
|---|---:|---:|---:|---:|
| 1 | 11 | 300 | 297 | 3 |
| 2 | 7 | 200 | 195 | 5 |
| Tổng | 18 | 500 | 492 | 8 |

Toàn bộ 500 câu và 2.000 phương án được đưa vào từ hai đề cương Markdown gốc. Đáp án đúng chỉ được lấy từ thẻ `<mark>...</mark>` của tài liệu đã cung cấp. Không tự sửa nội dung hoặc suy đoán đáp án.

Tám câu chưa có đáp án đánh dấu:
- HP1 — Bài 5: Câu 28, 29
- HP1 — Bài 11: Câu 5
- HP2 — Bài 3: Câu 5, 19
- HP2 — Bài 4: Câu 18
- HP2 — Bài 5: Câu 27
- HP2 — Bài 6: Câu 22

Các câu này được giữ lại nguyên vẹn và có thể bật/tắt thông qua tùy chọn **Gồm câu chưa có đáp án** (mặc định bật). Khi chọn đáp án, website ghi nhận lựa chọn nhưng không chấm đúng/sai, yêu cầu chuyển tiếp thủ công. Độ chính xác = số đúng / (số đúng + số sai) × 100%, làm tròn đến phần trăm nguyên. Nếu không có câu nào được chấm, hiển thị “—”. Tổng số câu vẫn bao gồm các câu chưa chấm.

Muốn bổ sung đáp án sau khi có xác nhận, sửa giá trị `correct` từ `null` thành ký hiệu đúng trong `js/questions.js`, đồng thời cập nhật thẻ đánh dấu trong tệp Markdown tương ứng. Không sửa ký hiệu nếu chưa được xác nhận.

## 3. Lưu tiến độ

Website sử dụng `localStorage` của trình duyệt để ghi nhớ chế độ sáng/tối, học phần và bài được chọn, tùy chọn, lượt ôn tập hiện tại cùng lịch sử đã hoàn thành. Tiến độ được lưu mỗi lần trả lời/chuyển câu và trước khi rời lượt ôn tập.

Bấm **Thoát lượt ôn tập → Lưu và thoát**; vào trang chủ và chọn **Tiếp tục ôn tập** để làm tiếp. Thời gian được cộng dồn; thời gian khi tab bị ẩn hoặc đã thoát không được tính tiếp.

Lịch sử, thống kê theo học phần/bài học và danh sách câu hay sai được tổng hợp từ những lượt đã hoàn thành. Nếu một câu từng sai được trả lời đúng ở lượt gần nhất, câu đó không còn nằm trong nhóm “Cần ôn lại” nhưng vẫn xuất hiện trong nhóm “Từng sai”. “Câu đúng gần nhất” là số câu riêng biệt mà kết quả gần nhất là đúng, không phải tổng lượt trả lời đúng.

Dữ liệu không đồng bộ giữa thiết bị, hồ sơ trình duyệt, tên miền, tệp HTML khác hoặc chế độ riêng tư. Chính sách lưu trữ với URL `file://` tùy trình duyệt; nếu lưu trữ bị chặn, website vẫn chạy nhưng thông báo rằng dữ liệu có thể mất khi đóng trang. Để lưu ổn định có thể triển khai trên GitHub Pages hoặc chạy máy chủ tĩnh cục bộ.

## 4. Triển khai GitHub Pages

1. Tạo repository mới.
2. Đưa **nội dung** thư mục `gdqp-quiz/` vào thư mục gốc repository (đảm bảo `index.html` ở root).
3. Trong Settings → Pages, chọn Deploy from a branch, nhánh main, thư mục / (root).
4. Mở URL do GitHub Pages cung cấp. Không cần môi trường build hay cấu hình server khác.

Nếu không muốn công khai đề cương, chọn dịch vụ lưu trữ có quyền truy cập phù hợp. Dữ liệu đáp án nằm trong JavaScript phía người dùng: website dùng để ôn tập, không dùng cho kỳ thi cần bảo mật đáp án.

## 5. Cấu trúc

```text
gdqp-quiz/
├── index.html
├── css/style.css
├── js/
│   ├── questions.js      # Dữ liệu, đã đối chiếu Markdown
│   ├── storage.js        # Lớp lưu cục bộ
│   ├── quiz.js           # Logic tạo đề, chấm điểm, thống kê
│   └── app.js            # Giao diện và luồng tương tác
├── data/
│   ├── hoc-phan-1.md     # Nguồn gốc
│   └── hoc-phan-2.md
├── tests/
│   ├── verify-data.mjs  # Đối chiếu dữ liệu độc lập
│   └── test-logic.mjs   # Kiểm tra logic và mô phỏng sự kiện
└── README.md
```

Bản HTML độc lập (nếu được tải riêng) đã nhúng toàn bộ CSS, JS và dữ liệu; không cần giải nén hay đặt cạnh các tệp khác.

## 6. Kiểm thử

Nếu có Node.js, chạy trong thư mục dự án:
```sh
node tests/verify-data.mjs
node tests/test-logic.mjs
```

Kết quả đã kiểm tra: đủ câu và đáp án đúng theo nguồn, bộ lọc học phần/bài, bật/tắt câu chưa chấm, phương án bị khóa sau khi chọn, chấm đủ 500 câu trong mô hình, mô phỏng tự chuyển câu, lưu/khôi phục, luyện câu sai, lịch sử và theme.

Giới hạn nghiệm thu: môi trường xây dựng không có trình Chromium chạy được và trình duyệt từ xa không truy cập máy chủ thử nghiệm nội bộ; vì vậy chưa chạy được kiểm thử giao diện trong trình duyệt thật, chưa xác nhận trực quan các kích thước mobile/tablet/PC hoặc Console trong trình duyệt thật. CSS đã dùng breakpoint 1200, 1000 và 700px; hỗ trợ bàn phím, tương phản theo chế độ sáng/tối và prefers-reduced-motion. Các kiểm tra Node.js là kiểm tra logic/mô phỏng sự kiện, không thay thế kiểm thử trực quan.

## 7. Design system
Giao diện thiết kế riêng theo yêu cầu bỏ qua GetDesign.md: nền giấy sáng, màu xanh lá đậm, panel bo góc, chế độ tối, trạng thái đúng/sai có cả màu và thông báo. Mọi thao tác chính được thiết kế cho màn hình cảm ứng.
