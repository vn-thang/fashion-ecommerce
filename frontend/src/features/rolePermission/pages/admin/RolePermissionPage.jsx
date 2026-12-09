import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import Button from '../../../../shared/components/Button';
import { rolePermissionApi } from '../../api/rolePermissionApi';

const groupLabels = {
  categories: 'Danh mục',
  brands: 'Thương hiệu',
  flash_sales: 'Flash Sale',
  products: 'Sản phẩm',
  orders: 'Đơn hàng',
  payments: 'Thanh toán',
  returns: 'Trả hàng',
  reviews: 'Đánh giá',
  chat: 'Chat',
  users: 'Người dùng'
};

const haveSamePermissions = (left, right) => {
  const leftSorted = [...left].sort();
  const rightSorted = [...right].sort();

  return (
    leftSorted.length === rightSorted.length &&
    leftSorted.every((permission, index) =>
      permission === rightSorted[index]
    )
  );
};

const RolePermissionPage = () => {
  const [roles, setRoles] = useState([]);
  const [savedPermissions, setSavedPermissions] =
    useState({});
  const [permissions, setPermissions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [savingRole, setSavingRole] = useState(null);

  useEffect(() => {
    let isActive = true;

    rolePermissionApi.getTemplates()
      .then(response => {
        if (!response.success) {
          throw new Error(
            response.message || 'Không tải được cấu hình phân quyền.'
          );
        }

        if (isActive) {
          setRoles(response.data.roles || []);
          setSavedPermissions(
            Object.fromEntries(
              (response.data.roles || []).map(role => [
                role.name,
                role.permissions
              ])
            )
          );
          setPermissions(response.data.permissions || []);
        }
      })
      .catch(error => {
        toast.error(
          error.response?.data?.message ||
          error.message ||
          'Không tải được cấu hình phân quyền.'
        );
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  const handleTogglePermission = (roleName, code) => {
    setRoles(currentRoles =>
      currentRoles.map(role => {
        if (role.name !== roleName) {
          return role;
        }

        const hasPermission = role.permissions.includes(code);
        const nextPermissions = hasPermission
          ? role.permissions.filter(item => item !== code)
          : [...role.permissions, code];

        return {
          ...role,
          permissions: nextPermissions.sort()
        };
      })
    );
  };

  const handleSave = async role => {
    setSavingRole(role.name);

    try {
      const response = await rolePermissionApi.updateTemplate(
        role.name,
        role.permissions
      );

      if (!response.success) {
        throw new Error(
          response.message || 'Không thể lưu cấu hình phân quyền.'
        );
      }

      setRoles(currentRoles =>
        currentRoles.map(item =>
          item.name === role.name
            ? response.data
            : item
        )
      );
      setSavedPermissions(currentPermissions => ({
        ...currentPermissions,
        [role.name]: response.data.permissions
      }));
      toast.success(`Đã cập nhật quyền cho ${role.name}.`);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        error.message ||
        'Không thể lưu cấu hình phân quyền.'
      );
    } finally {
      setSavingRole(null);
    }
  };

  const groupedPermissions = permissions.reduce(
    (groups, permission) => {
      const [group] = permission.code.split('.');
      groups[group] = groups[group] || [];
      groups[group].push(permission);
      return groups;
    },
    {}
  );

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <header>
        <h1 className="text-xl font-black text-slate-800">
          Quản lý phân quyền
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Chọn các quyền được gán cho từng role.
        </p>
      </header>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Thay đổi áp dụng cho tất cả tài khoản thuộc role tương ứng.
        Quyền quản lý role và xem audit log chỉ Admin được sử dụng;
        role Admin luôn giữ toàn quyền.
      </div>

      {isLoading ? (
        <div className="rounded-xl border bg-white p-8 text-center text-sm text-gray-500">
          Đang tải cấu hình quyền...
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {roles.map(role => {
            const hasChanges = !haveSamePermissions(
              role.permissions,
              savedPermissions[role.name] || []
            );

            return (
              <section
                key={role.name}
                className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
              >
                <div className="flex items-start justify-between gap-4 border-b border-gray-100 p-5">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">
                      {role.name}
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      {role.description}
                    </p>
                    <p className="mt-2 text-xs text-gray-400">
                      {role.permissions.length} quyền đang được cấp
                    </p>
                  </div>
                  <Button
                    size="sm"
                    disabled={!hasChanges || savingRole !== null}
                    isLoading={savingRole === role.name}
                    onClick={() => handleSave(role)}
                  >
                    Lưu thay đổi
                  </Button>
                </div>

                <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
                  {Object.entries(groupedPermissions).map(
                    ([group, groupPermissions]) => (
                      <fieldset key={group}>
                        <legend className="mb-2 text-sm font-semibold text-slate-700">
                          {groupLabels[group] || group}
                        </legend>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {groupPermissions.map(permission => (
                            <label
                              key={permission.code}
                              className="flex cursor-pointer items-start gap-2 rounded-lg border border-gray-100 p-2.5 hover:bg-slate-50"
                            >
                              <input
                                type="checkbox"
                                checked={role.permissions.includes(
                                  permission.code
                                )}
                                disabled={savingRole !== null}
                                onChange={() =>
                                  handleTogglePermission(
                                    role.name,
                                    permission.code
                                  )
                                }
                                className="mt-0.5 accent-indigo-600"
                              />
                              <span className="min-w-0">
                                <span className="block text-xs font-medium text-slate-700">
                                  {permission.code}
                                </span>
                                {permission.description && (
                                  <span className="mt-0.5 block text-[11px] text-gray-500">
                                    {permission.description}
                                  </span>
                                )}
                              </span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RolePermissionPage;
