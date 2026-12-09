import { useState } from 'react';
import Modal from '../../../../shared/components/Modal';
import Button from '../../../../shared/components/Button';

const roles = ['Customer', 'Staff', 'Admin'];

const UserRoleModal = ({
  isOpen,
  onClose,
  user,
  onConfirm,
  isLoading
}) => {
  const [role, setRole] = useState(user?.role || 'Customer');

  if (!user) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Thay đổi vai trò"
      size="md"
      footer={
        <>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            Hủy
          </Button>
          <Button
            onClick={() => onConfirm(role)}
            disabled={role === user.role}
            isLoading={isLoading}
          >
            Lưu vai trò
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="font-semibold text-slate-800">
            {user.fullName || 'Người dùng'}
          </p>
          <p className="text-sm text-gray-500">{user.email}</p>
        </div>

        <div>
          <label
            htmlFor="user-role"
            className="mb-1.5 block text-sm font-medium text-gray-700"
          >
            Vai trò
          </label>
          <select
            id="user-role"
            value={role}
            onChange={event => setRole(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            {roles.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Vai trò mới có hiệu lực sau khi người dùng đăng nhập lại.
        </p>
      </div>
    </Modal>
  );
};

export default UserRoleModal;
