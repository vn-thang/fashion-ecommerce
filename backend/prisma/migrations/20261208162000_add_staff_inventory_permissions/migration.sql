INSERT INTO "Permission" ("id", "code", "description")
VALUES
  (md5('inventory.read' || random()::text)::uuid, 'inventory.read', 'Xem tồn kho và lịch sử giao dịch'),
  (md5('inventory.import' || random()::text)::uuid, 'inventory.import', 'Nhập hàng vào kho'),
  (md5('inventory.export' || random()::text)::uuid, 'inventory.export', 'Xuất hàng khỏi kho'),
  (md5('inventory.adjust' || random()::text)::uuid, 'inventory.adjust', 'Điều chỉnh tồn kho')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p
  ON p."code" IN (
    'inventory.read',
    'inventory.import',
    'inventory.export',
    'inventory.adjust'
  )
WHERE r."name" = 'Staff'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
