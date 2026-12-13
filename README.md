# FashionHub

FashionHub là website thương mại điện tử thời trang, gồm cửa hàng dành cho khách hàng và trang quản trị. Dự án sử dụng React/Vite, Node.js/Express, PostgreSQL, Prisma và Redis.

## Chức năng chính

- Khách hàng có thể duyệt sản phẩm, quản lý giỏ hàng và địa chỉ, thanh toán VNPay, theo dõi đơn hàng, yêu cầu đổi trả và gửi đánh giá.
- Đăng ký, xác thực email, quản lý hồ sơ và đổi mật khẩu.
- Admin quản lý cửa hàng, sản phẩm, danh mục, thương hiệu, đơn hàng, thanh toán, người dùng, đổi trả và đánh giá; Staff được cấp quyền theo chức năng.
- Quản lý kho hỗ trợ nhập/xuất hàng loạt bằng Excel, điều chỉnh tồn và xem lịch sử giao dịch.
- Dashboard vận hành và Audit Log hỗ trợ theo dõi tình hình hoạt động, tồn kho và thao tác của nhân viên.
- RBAC cho Admin, Staff và Customer; quyền của Staff và Customer có thể cấu hình theo chức năng.
- Mã giảm giá, Flash Sale, thông báo cho khách hàng và nhân viên theo quyền xử lý, cùng chat realtime hỗ trợ khách hàng.
- Tích hợp VNPay, Firebase Cloud Messaging, Cloudinary và Google Apps Script để gửi email.

## Yêu cầu

- Node.js 22.12 trở lên và npm.
- Docker Desktop có Docker Compose.

## Cấu hình môi trường

Tạo các tệp `.env` cục bộ; không commit chúng lên Git. Giá trị `VITE_*` được đưa vào mã frontend, không dùng cho secret hoặc khóa riêng tư.

### `.env` ở thư mục gốc

Docker Compose dùng biến này để tạo PostgreSQL:

```env
POSTGRES_PASSWORD=<mat-khau-postgres>
```

### `backend/.env`

Backend chạy trong Docker Compose nên dùng hostname `postgres` và `redis`:

```env
PORT=3000
FRONTEND_URL=http://localhost:5173
DATABASE_URL=postgresql://postgres:<mat-khau-postgres>@postgres:5432/fashion_ecommerce?schema=public
REDIS_URL=redis://redis:6379
JWT_ACCESS_SECRET=<chuoi-bi-mat-dai-va-ngau-nhien>
JWT_REFRESH_SECRET=<chuoi-bi-mat-dai-va-ngau-nhien>
FIREBASE_PROJECT_ID=<firebase-project-id>
FIREBASE_CLIENT_EMAIL=<firebase-service-account-email>
FIREBASE_PRIVATE_KEY=<firebase-private-key>
GEMINI_API_KEY=<gemini-api-key>
GEMINI_MODEL=gemini-flash-lite-latest
```

Mật khẩu trong `DATABASE_URL` phải khớp với `POSTGRES_PASSWORD`. Backend yêu cầu đủ ba biến Firebase Admin khi khởi động; giữ đúng định dạng xuống dòng của private key.

Cấu hình thêm khi sử dụng:

- AI chatbot: `GEMINI_API_KEY` và tùy chọn `GEMINI_MODEL`. Khóa Gemini chỉ đặt ở backend, không dùng biến `VITE_*`.
- Giới hạn chi phí AI: `AI_DAILY_COST_LIMIT_USD`, `AI_COST_PER_1M_INPUT_USD`, `AI_COST_PER_1M_OUTPUT_USD`.
- Cơ chế gián đoạn nhà cung cấp AI: `AI_PROVIDER_FAILURE_THRESHOLD` và `AI_PROVIDER_COOLDOWN_MS`.
- Lưu trữ dữ liệu AI: `AI_DATA_RETENTION_DAYS`. Job xóa hội thoại AI cũ chạy hàng ngày lúc 03:00.

- Tải ảnh lên: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.

- Gửi email xác thực/đặt lại mật khẩu: `EMAIL_APPS_SCRIPT_URL`, `EMAIL_APPS_SCRIPT_SECRET` (secret tối thiểu 32 ký tự).

- VNPay: `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL`, `VNPAY_RETURN_URL`, `VNPAY_IPN_URL`, `VNPAY_API`.

- Đơn hàng và mô phỏng giao hàng: `ORDER_EXPIRE_MINUTES`, `SHIPPING_SIMULATION_ENABLED`, `SHIPPING_PROCESSING_DELAY_MINUTES`, `SHIPPING_DELIVERY_DELAY_MINUTES`.

Admin có thể theo dõi thống kê AI và tra cứu phản hồi/hội thoại tại Admin → Quản lý AI Chat. AI chatbot tra cứu đơn hàng trong phạm vi tài khoản khách đã đăng nhập, lưu log hoạt động và nhận đánh giá câu trả lời. 

### `frontend/.env`

Điền cấu hình Firebase Web của dự án và các địa chỉ local:

```env
VITE_FIREBASE_API_KEY=<firebase-web-api-key>
VITE_FIREBASE_AUTH_DOMAIN=<firebase-auth-domain>
VITE_FIREBASE_PROJECT_ID=<firebase-project-id>
VITE_FIREBASE_STORAGE_BUCKET=<firebase-storage-bucket>
VITE_FIREBASE_MESSAGING_SENDER_ID=<firebase-messaging-sender-id>
VITE_FIREBASE_APP_ID=<firebase-app-id>
VITE_FIREBASE_VAPID_KEY=<firebase-web-push-vapid-key>
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
```

Khởi động lại Vite sau khi thay đổi biến môi trường frontend.

## Chạy local

Tại thư mục gốc dự án, mở PowerShell và khởi động database, Redis:

```powershell
docker compose up -d postgres redis
```

Chạy migration rồi khởi động backend:

```powershell
docker compose run --rm --build backend npx prisma migrate deploy
docker compose up -d backend
```

Ở terminal khác, cài dependencies và chạy frontend:

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

Mở URL được Vite hiển thị (thường là `http://localhost:5173`). Backend API ở `http://localhost:3000/api`; tài liệu API ở `http://localhost:3000/api-docs`.

PostgreSQL được publish tại cổng host `5433`; Redis chỉ truy cập trong Docker network. Để dừng container mà vẫn giữ dữ liệu:

```powershell
Set-Location ..
docker compose down
```

Những lần chạy tiếp theo, dùng `docker compose up -d` tại thư mục gốc và chạy `npm run dev` trong `frontend`. Migration chỉ cần chạy lại khi có migration mới.

## Nhập và xuất kho bằng Excel

Trong Admin → Quản lý kho:

- **Nhập Excel**: tải file mẫu, mỗi dòng là một SKU/biến thể. SKU đã có chỉ được cộng tồn; SKU mới có thể tạo biến thể hoặc sản phẩm mới.
- **Xuất Excel**: xem danh sách SKU/biến thể có sẵn theo từng trang, tích chọn các dòng cần xuất (có thể lọc/tìm nếu muốn), rồi tải file chỉ chứa các SKU đã chọn cùng thông tin sản phẩm và tồn hiện tại.
- **Tải báo cáo Excel** tải tồn kho hiện tại để đối soát, không làm thay đổi số lượng.

## Kiểm tra frontend

```powershell
Set-Location .\frontend
npm run lint
npm run build
```

## Triển khai

- **Frontend:** deploy thư mục `frontend` lên Vercel. `frontend/vercel.json` đã cấu hình rewrite cho React Router. Thiết lập các biến `VITE_FIREBASE_*`, `VITE_API_URL` (URL backend kèm `/api`) và `VITE_SOCKET_URL` (origin backend, không kèm `/api`).
- **Backend:** deploy bằng `backend/Dockerfile` trên dịch vụ hỗ trợ Docker. Cấu hình PostgreSQL, Redis và các biến môi trường production; đặt `FRONTEND_URL` bằng origin frontend để CORS hoạt động. Chạy `npx prisma migrate deploy` với database production trong quy trình release.

Không đưa secret production vào repository hoặc các biến `VITE_*`.
