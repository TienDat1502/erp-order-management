# App Quản lý Đơn hàng (Express.js + MySQL)

Ứng dụng nhỏ quản lý đơn hàng và báo cáo doanh thu theo ngày, được xây dựng bằng **Node.js / Express.js** và **MySQL**, kèm giao diện web đơn giản và test tự động.

## 1. Yêu cầu môi trường

- **Node.js** >= 18 (khuyến nghị Node 20/22 để dùng `node --test` có sẵn)
- **MySQL** >= 8.0 (hoặc MariaDB tương thích `CHECK` constraint)

## 2. Cách cài đặt và chạy

1. Cài đặt thư viện:
   ```bash
   npm install
   ```

2. Tạo file `.env` từ file mẫu:
   ```bash
   cp .env.example .env
   ```
   Cập nhật thông tin kết nối MySQL trong `.env`:
   ```env
   PORT=3000
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=erp_orders
   ```

3. (Tuỳ chọn) Khởi tạo database thủ công bằng file SQL:
   ```bash
   mysql -u root -p < sql/schema.sql
   ```
   > Lưu ý: Khi chạy `npm start`, ứng dụng cũng tự động tạo database (`DB_NAME`) và bảng `orders` nếu chưa tồn tại.

4. Chạy server:
   ```bash
   npm start
   ```
   Mở trình duyệt tại: `http://localhost:3000`

5. Chạy test tự động:
   ```bash
   npm test
   ```
   > Test tự động dùng `node --test` kiểm tra toàn bộ API HTTP, rule kiểm tra dữ liệu ở server, khoá trạng thái và logic báo cáo doanh thu (chạy bằng repository bộ nhớ tạm nên không cần kết nối MySQL thật khi chạy `npm test`).

## 3. Các endpoint API chính

- `GET /api/orders` — Lấy danh sách đơn hàng (mới nhất trước)
- `GET /api/orders/:id` — Lấy chi tiết 1 đơn hàng
- `POST /api/orders` — Tạo đơn mới (server ép trạng thái `Mới` và tự tính `total_amount = quantity * unit_price`)
- `PUT /api/orders/:id` — Sửa thông tin đơn (chỉ cho phép khi trạng thái là `Mới`, server tự tính lại `total_amount`)
- `PATCH /api/orders/:id/status` — Đổi trạng thái (`{ "status": "Đã giao" | "Hủy" }`, chỉ cho phép khi đang ở trạng thái `Mới`)
- `GET /api/reports/daily-revenue` — Báo cáo doanh thu theo ngày (chỉ tính đơn `Đã giao`, nhóm theo ngày giao hàng `delivered_at`)

## 4. Các giả định đã đặt

- **Mỗi đơn một mặt hàng:** Lưu trực tiếp thông tin mặt hàng (`item_name`), số lượng (`quantity`), đơn giá (`unit_price`) trong bảng `orders` đúng theo đề bài.
- **Số lượng & đơn giá:** Hỗ trợ số thực dương tối đa 2 chữ số thập phân (`DECIMAL`), bắt buộc `> 0`. Thành tiền được làm tròn 2 chữ số thập phân ở server.
- **Thời điểm giao hàng & múi giờ báo cáo:** Dùng cột `delivered_at` (server tự gán lúc chuyển sang `Đã giao`) để tính ngày giao hàng cho báo cáo doanh thu, quy đổi về giờ Việt Nam (`UTC+7` / `Asia/Ho_Chi_Minh`).
- **Tách riêng sửa thông tin và đổi trạng thái:** `PUT /api/orders/:id` chỉ sửa thông tin hàng hoá/khách hàng khi đơn còn `Mới`; `PATCH /api/orders/:id/status` dùng để chốt sang `Đã giao` hoặc `Hủy`. Khi đã `Đã giao` hoặc `Hủy`, server trả HTTP `409 Conflict` nếu cố sửa hoặc đổi trạng thái.

## 5. Phần chưa làm (ngoài phạm vi bài test)

- Chưa có đăng nhập / phân quyền người dùng.
- Chưa có phân trang, tìm kiếm hoặc lọc theo khoảng ngày trên giao diện (chỉ làm danh sách và bảng báo cáo đủ dùng theo yêu cầu).
- Chưa viết integration test chạy trực tiếp trên MySQL thật (hiện tại test tự động kiểm tra luồng HTTP + Service với in-memory repository).
