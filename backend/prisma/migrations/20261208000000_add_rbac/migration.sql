CREATE TABLE "Role" (
  "id" UUID NOT NULL,
  "name" VARCHAR(20) NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Permission" (
  "id" UUID NOT NULL,
  "code" VARCHAR(100) NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RolePermission" (
  "roleId" UUID NOT NULL,
  "permissionId" UUID NOT NULL,
  CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId", "permissionId")
);

CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");
CREATE INDEX "RolePermission_permissionId_idx" ON "RolePermission"("permissionId");

ALTER TABLE "RolePermission"
  ADD CONSTRAINT "RolePermission_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RolePermission_permissionId_fkey"
  FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Role" ("id", "name", "description")
VALUES
  (md5('Admin' || random()::text)::uuid, 'Admin', 'Toàn quyền quản trị hệ thống'),
  (md5('Staff' || random()::text)::uuid, 'Staff', 'Nhân viên vận hành đơn hàng và hỗ trợ khách'),
  (md5('Customer' || random()::text)::uuid, 'Customer', 'Khách hàng mua sắm');

INSERT INTO "Permission" ("id", "code", "description")
VALUES
  (md5('*' || random()::text)::uuid, '*', 'Toàn quyền'),
  (md5('categories.read' || random()::text)::uuid, 'categories.read', 'Xem danh mục'),
  (md5('categories.create' || random()::text)::uuid, 'categories.create', 'Tạo danh mục'),
  (md5('categories.update' || random()::text)::uuid, 'categories.update', 'Cập nhật danh mục'),
  (md5('categories.delete' || random()::text)::uuid, 'categories.delete', 'Xóa danh mục'),
  (md5('brands.read' || random()::text)::uuid, 'brands.read', 'Xem thương hiệu'),
  (md5('brands.create' || random()::text)::uuid, 'brands.create', 'Tạo thương hiệu'),
  (md5('brands.update' || random()::text)::uuid, 'brands.update', 'Cập nhật thương hiệu'),
  (md5('brands.delete' || random()::text)::uuid, 'brands.delete', 'Xóa thương hiệu'),
  (md5('flash_sales.read' || random()::text)::uuid, 'flash_sales.read', 'Xem flash sale'),
  (md5('flash_sales.create' || random()::text)::uuid, 'flash_sales.create', 'Tạo flash sale'),
  (md5('flash_sales.update' || random()::text)::uuid, 'flash_sales.update', 'Cập nhật flash sale'),
  (md5('flash_sales.delete' || random()::text)::uuid, 'flash_sales.delete', 'Xóa flash sale'),
  (md5('products.read' || random()::text)::uuid, 'products.read', 'Xem sản phẩm'),
  (md5('products.create' || random()::text)::uuid, 'products.create', 'Tạo sản phẩm'),
  (md5('products.update' || random()::text)::uuid, 'products.update', 'Cập nhật sản phẩm'),
  (md5('products.delete' || random()::text)::uuid, 'products.delete', 'Xóa sản phẩm'),
  (md5('orders.read' || random()::text)::uuid, 'orders.read', 'Xem đơn hàng'),
  (md5('orders.create' || random()::text)::uuid, 'orders.create', 'Tạo đơn hàng'),
  (md5('orders.update' || random()::text)::uuid, 'orders.update', 'Cập nhật đơn hàng'),
  (md5('orders.delete' || random()::text)::uuid, 'orders.delete', 'Xóa hoặc hủy đơn hàng'),
  (md5('payments.read' || random()::text)::uuid, 'payments.read', 'Xem thanh toán'),
  (md5('payments.create' || random()::text)::uuid, 'payments.create', 'Tạo thanh toán'),
  (md5('payments.update' || random()::text)::uuid, 'payments.update', 'Cập nhật thanh toán'),
  (md5('payments.delete' || random()::text)::uuid, 'payments.delete', 'Xóa thanh toán'),
  (md5('returns.read' || random()::text)::uuid, 'returns.read', 'Xem yêu cầu trả hàng'),
  (md5('returns.create' || random()::text)::uuid, 'returns.create', 'Tạo yêu cầu trả hàng'),
  (md5('returns.update' || random()::text)::uuid, 'returns.update', 'Cập nhật yêu cầu trả hàng'),
  (md5('returns.delete' || random()::text)::uuid, 'returns.delete', 'Xóa yêu cầu trả hàng'),
  (md5('reviews.read' || random()::text)::uuid, 'reviews.read', 'Xem đánh giá'),
  (md5('reviews.create' || random()::text)::uuid, 'reviews.create', 'Tạo đánh giá'),
  (md5('reviews.update' || random()::text)::uuid, 'reviews.update', 'Cập nhật đánh giá'),
  (md5('reviews.delete' || random()::text)::uuid, 'reviews.delete', 'Xóa đánh giá'),
  (md5('chat.read' || random()::text)::uuid, 'chat.read', 'Xem chat'),
  (md5('chat.create' || random()::text)::uuid, 'chat.create', 'Tạo cuộc trò chuyện'),
  (md5('chat.update' || random()::text)::uuid, 'chat.update', 'Cập nhật hoặc gửi chat'),
  (md5('chat.delete' || random()::text)::uuid, 'chat.delete', 'Đóng hoặc xóa chat'),
  (md5('users.read' || random()::text)::uuid, 'users.read', 'Xem người dùng'),
  (md5('users.update' || random()::text)::uuid, 'users.update', 'Cập nhật người dùng'),
  (md5('users.manage_roles' || random()::text)::uuid, 'users.manage_roles', 'Quản lý role người dùng'),
  (md5('audit_logs.read' || random()::text)::uuid, 'audit_logs.read', 'Xem audit log');

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."code" = '*'
WHERE r."name" = 'Admin';

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."code" IN (
  'categories.read',
  'brands.read',
  'flash_sales.read',
  'products.read',
  'products.create',
  'products.update',
  'products.delete',
  'orders.read',
  'orders.create',
  'orders.update',
  'orders.delete',
  'payments.read',
  'payments.create',
  'payments.update',
  'payments.delete',
  'returns.read',
  'returns.create',
  'returns.update',
  'returns.delete',
  'reviews.read',
  'reviews.create',
  'reviews.update',
  'reviews.delete',
  'chat.read',
  'chat.create',
  'chat.update',
  'chat.delete'
)
WHERE r."name" = 'Staff';

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."code" IN (
  'orders.create',
  'orders.read',
  'orders.update',
  'payments.read',
  'payments.create',
  'returns.create',
  'returns.read',
  'reviews.create',
  'reviews.read',
  'chat.create',
  'chat.read',
  'chat.update'
)
WHERE r."name" = 'Customer';

