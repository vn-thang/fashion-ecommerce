# FashionHub

FashionHub là nền tảng thương mại điện tử thời trang gồm website mua sắm dành cho khách hàng và hệ thống quản trị dành cho Admin, Staff. Dự án hỗ trợ các nghiệp vụ từ khám phá sản phẩm, đặt hàng, thanh toán đến quản lý kho và chăm sóc khách hàng.

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express |
| Cơ sở dữ liệu và ORM | PostgreSQL, Prisma |
| Cache và dữ liệu tạm thời | Redis |
| Xác thực và phân quyền | JWT, RBAC |
| Giao tiếp realtime | Socket.IO |
| AI | Google Gemini API |
| Thanh toán | VNPay |
| Thông báo đẩy | Firebase Cloud Messaging |
| Lưu trữ hình ảnh | Cloudinary |
| Email | Google Apps Script |
| Triển khai | Vercel, Docker |

## Tính năng

### Dành cho khách hàng

- Đăng ký, xác thực email, đăng nhập và quản lý hồ sơ, địa chỉ.
- Tìm kiếm, lọc và xem thông tin sản phẩm, danh mục, thương hiệu, màu sắc, kích thước và biến thể.
- Quản lý giỏ hàng, đặt hàng, áp dụng mã giảm giá và thanh toán qua VNPay.
- Theo dõi đơn hàng, gửi yêu cầu đổi trả và đánh giá sản phẩm.
- Nhận thông báo về đơn hàng và các hoạt động liên quan; hỗ trợ thông báo đẩy trên thiết bị.
- Trao đổi realtime với nhân viên qua Live Chat.
- Sử dụng AI Chatbot để tìm kiếm, so sánh và nhận tư vấn sản phẩm, size, phối đồ; tra cứu chính sách cửa hàng. Khách hàng đã đăng nhập có thể tra cứu đơn hàng thuộc tài khoản của mình.

### Dành cho Admin và Staff

- Quản lý sản phẩm, biến thể, danh mục, thương hiệu, người dùng, đơn hàng, thanh toán, đổi trả, đánh giá, mã giảm giá và Flash Sale.
- Quản lý tồn kho theo SKU/biến thể: điều chỉnh tồn, theo dõi lịch sử giao dịch, nhập Excel và xuất danh sách SKU hoặc báo cáo tồn kho.
- Theo dõi dashboard hoạt động và Audit Log.
- Quản lý quyền truy cập theo vai trò và chức năng. Quyền của Staff và Customer có thể được cấu hình trong phạm vi hệ thống.
- Theo dõi thống kê AI Chat, lịch sử hội thoại và phản hồi của khách hàng.
- Nhận thông báo theo quyền xử lý và nghiệp vụ liên quan.

## Kiến trúc tổng quan

```text
Khách hàng / Admin / Staff
            |
            v
     React + Vite
            |
      REST API / Socket.IO
            |
            v
    Node.js + Express
      /      |       \
     v       v        v
PostgreSQL  Redis  Dịch vụ ngoài
                  Gemini, VNPay,
                  Firebase, Cloudinary,
                  Google Apps Script
```

Backend xử lý nghiệp vụ, xác thực, phân quyền và tích hợp dịch vụ. PostgreSQL lưu dữ liệu chính; Redis phục vụ cache và một số dữ liệu tạm thời.

## Yêu cầu

- Node.js 22.12 trở lên và npm.
- Docker Desktop có Docker Compose.
- Git để lấy mã nguồn.

Kiểm tra công cụ:

```powershell
node -v
npm -v
docker --version
docker compose version
```

## Cấu hình môi trường

Tạo các tệp `.env` cục bộ theo môi trường sử dụng. Không commit các tệp này hoặc giá trị secret lên Git.

### Thư mục gốc: `.env`

Docker Compose dùng biến sau để khởi tạo PostgreSQL:

```env
POSTGRES_PASSWORD=<mat-khau-postgres>
```

### Backend: `backend/.env`

Backend chạy trong Docker Compose nên dùng hostname `postgres` và `redis` cho các dịch vụ tương ứng:

```env
PORT=3000
FRONTEND_URL=http://localhost:5173
DATABASE_URL=postgresql://postgres:<mat-khau-postgres>@postgres:5432/fashion_ecommerce?schema=public
REDIS_URL=redis://redis:6379
JWT_ACCESS_SECRET=<chuoi-bi-mat-ngau-nhien>
JWT_REFRESH_SECRET=<chuoi-bi-mat-ngau-nhien>

FIREBASE_PROJECT_ID=<firebase-project-id>
FIREBASE_CLIENT_EMAIL=<firebase-service-account-email>
FIREBASE_PRIVATE_KEY=<firebase-private-key>

GEMINI_API_KEY=<gemini-api-key>
```

Mật khẩu trong `DATABASE_URL` phải khớp với `POSTGRES_PASSWORD`. Backend cần cấu hình Firebase Admin để khởi động; giữ nguyên định dạng xuống dòng của private key.

Các cấu hình tích hợp khác, chỉ cần thiết khi sử dụng tính năng tương ứng:

- **AI:** `GEMINI_API_KEY` là khóa cần thiết để gọi Gemini. `GEMINI_MODEL` và các biến `AI_*` dùng để chọn model, cấu hình giới hạn chi phí, cơ chế tạm ngưng khi nhà cung cấp lỗi và thời hạn lưu dữ liệu.
- **Ảnh:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- **Email:** `EMAIL_APPS_SCRIPT_URL`, `EMAIL_APPS_SCRIPT_SECRET`.
- **Thanh toán:** các biến `VNPAY_*`.
- **Đơn hàng và giao hàng mô phỏng:** `ORDER_EXPIRE_MINUTES`, `SHIPPING_SIMULATION_ENABLED`, `SHIPPING_PROCESSING_DELAY_MINUTES`, `SHIPPING_DELIVERY_DELAY_MINUTES`.

Không đặt khóa Gemini, JWT secret, private key Firebase Admin, Cloudinary secret hoặc VNPay secret trong biến `VITE_*`.

### Frontend: `frontend/.env`

Cấu hình Firebase Web và Firebase Cloud Messaging bằng các biến `VITE_FIREBASE_*` mà ứng dụng sử dụng. Đồng thời đặt địa chỉ backend:

```env
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
```

Các biến có tiền tố `VITE_` được đưa vào mã frontend khi build, vì vậy không dùng chúng để lưu secret. Khởi động lại Vite sau khi thay đổi môi trường.

## Chạy dự án local

Clone repository, sau đó mở PowerShell tại thư mục gốc dự án. Thay `<repository-url>` bằng URL Git của repository:

```powershell
git clone <repository-url>
Set-Location .\fashion-ecommerce
```

Các lệnh Docker dưới đây chạy từ thư mục gốc repository.

### 1. Khởi động PostgreSQL và Redis

```powershell
docker compose up -d postgres redis
docker compose ps
```

PostgreSQL được publish tại cổng `5433` trên máy host. Redis chỉ truy cập trong Docker network.

### 2. Chạy database migration

Đợi PostgreSQL sẵn sàng, sau đó chạy:

```powershell
docker compose run --rm --build backend npx prisma migrate deploy
```

### 3. Khởi động backend

```powershell
docker compose up -d backend
docker compose ps
```

- API: `http://localhost:3000/api`
- Tài liệu API: `http://localhost:3000/api-docs`

### 4. Khởi động frontend

Mở terminal mới:

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

Truy cập URL Vite hiển thị trong terminal, thường là `http://localhost:5173`.

## Quản lý kho bằng Excel

Trong **Admin → Quản lý kho**, người dùng có quyền phù hợp có thể:

- Tải file mẫu và nhập dữ liệu theo SKU/biến thể.
- Xem kết quả kiểm tra dữ liệu trước khi xác nhận nhập.
- Cộng tồn cho SKU đã có; tạo biến thể hoặc sản phẩm mới từ SKU chưa có nếu dữ liệu hợp lệ.
- Chọn SKU cần xuất và tải danh sách tương ứng.
- Tải báo cáo tồn kho hiện tại để đối soát. Tải báo cáo không làm thay đổi tồn kho.

Các thao tác nhập, xuất và điều chỉnh tồn kho được ghi nhận trong lịch sử giao dịch kho.

## AI Chatbot và hỗ trợ khách hàng

AI Chatbot sử dụng Google Gemini API và dữ liệu của hệ thống để hỗ trợ tìm kiếm, so sánh, tư vấn sản phẩm, size và phối đồ; đồng thời tra cứu chính sách cửa hàng. Tra cứu đơn hàng chỉ áp dụng trong phạm vi tài khoản khách hàng đã đăng nhập.

Tại **Admin → Quản lý AI Chat**, Admin có thể theo dõi thống kê, xem hội thoại và phản hồi của khách hàng. Hệ thống ghi nhận hoạt động AI, hỗ trợ cấu hình giới hạn chi phí và thời hạn lưu dữ liệu. Job dọn dẹp hội thoại cũ được lên lịch chạy hằng ngày lúc 03:00.

Live Chat cho phép khách hàng trao đổi realtime với nhân viên hỗ trợ.

## Kiểm tra chất lượng

Chạy các lệnh sau từ thư mục gốc repository:

Frontend:

```powershell
Set-Location .\frontend
npm run lint
npm run build
```

Backend:

```powershell
Set-Location .\backend
npm ci
npm test
```

## Triển khai

### Frontend

Deploy thư mục `frontend` lên Vercel. Cấu hình các biến môi trường Firebase Web `VITE_FIREBASE_*`, cùng `VITE_API_URL` và `VITE_SOCKET_URL`.

- `VITE_API_URL` là URL backend kèm `/api`.
- `VITE_SOCKET_URL` là origin backend, không kèm `/api`.
- `frontend/vercel.json` đã cấu hình rewrite cho React Router.

### Backend

Deploy bằng `backend/Dockerfile` trên dịch vụ hỗ trợ Docker. Cấu hình PostgreSQL, Redis, các biến môi trường backend và `FRONTEND_URL` bằng origin của frontend để CORS hoạt động.

Chạy migration trong quy trình release, với `DATABASE_URL` trỏ đến database production:

```bash
npx prisma migrate deploy
```

Không commit secret production hoặc đưa secret vào các biến `VITE_*`.

## Dừng dịch vụ local

Tại thư mục gốc, dừng các container nhưng giữ nguyên dữ liệu trong Docker volumes:

```powershell
docker compose down
```

Khởi động lại các dịch vụ:

```powershell
docker compose up -d
```

Sau đó chạy frontend bằng `npm run dev` trong thư mục `frontend`.
