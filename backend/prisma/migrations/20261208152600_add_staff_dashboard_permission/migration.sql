INSERT INTO "Permission" ("id", "code", "description")
VALUES (
  md5('dashboard.read' || random()::text)::uuid,
  'dashboard.read',
  'Xem Dashboard vận hành'
)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" AS r
JOIN "Permission" AS p
  ON p."code" = 'dashboard.read'
WHERE r."name" = 'Staff'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
