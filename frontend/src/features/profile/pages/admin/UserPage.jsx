import { useState } from 'react';

import UserHeader from '../../components/admin/UserHeader';
import UserFilter from '../../components/admin/UserFilter';
import UserTable from '../../components/admin/UserTable';
import UserDetailModal from '../../components/admin/UserDetailModal';
import UserStatusModal from '../../components/admin/UserStatusModal';
import UserRoleModal from '../../components/admin/UserRoleModal';

import { useAdminUser } from '../../hooks/admin/useAdminUser';
import { useAuth } from '../../../auth/store/authContext';

const UserPage = () => {
  const { user: currentUser } = useAuth();
  const {
    users,
    selectedUser,
    filters,

    currentPage,
    totalPages,

    isLoading,

    handlePageChange,
    handleFilterChange,
    handleSearch,

    loadUserDetail,
    updateUserStatus,
    updateUserRole
  } = useAdminUser();

  const [openDetail, setOpenDetail] = useState(false);
  const [openStatus, setOpenStatus] = useState(false);
  const [openRole, setOpenRole] = useState(false);
  const [selectedStatusUser, setSelectedStatusUser] =
    useState(null);
  const [selectedRoleUser, setSelectedRoleUser] =
    useState(null);
  const [isRoleUpdating, setIsRoleUpdating] =
    useState(false);

const handleOpenDetail = async userId => {
  await loadUserDetail(userId);
  setOpenDetail(true);
};

  const handleOpenStatus = user => {
    setSelectedStatusUser(user);
    setOpenStatus(true);
  };

  const handleOpenRole = user => {
    setSelectedRoleUser(user);
    setOpenRole(true);
  };

  const handleConfirmStatus = async isActive => {
    const success = await updateUserStatus(
      selectedStatusUser.id,
      isActive
    );

    if (success) {
      setOpenStatus(false);
      setSelectedStatusUser(null);
    }
  };

  const handleConfirmRole = async role => {
    setIsRoleUpdating(true);
    try {
      const success = await updateUserRole(
        selectedRoleUser.id,
        role
      );

      if (success) {
        setOpenRole(false);
        setSelectedRoleUser(null);
      }
    } finally {
      setIsRoleUpdating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto animate-fadeIn">
      <UserHeader />

      <UserFilter
        filters={filters}
        onChange={handleFilterChange}
        onSearch={handleSearch}
      />

     <UserTable
  users={users}
  isLoading={isLoading}
  currentPage={currentPage}
  totalPages={totalPages}
  onPageChange={handlePageChange}
  onView={handleOpenDetail}
  onToggleStatus={handleOpenStatus}
  onChangeRole={handleOpenRole}
  currentUserId={currentUser?.id}
/>

   <UserDetailModal
  isOpen={openDetail}
  onClose={() => setOpenDetail(false)}
  user={selectedUser}
/>

<UserStatusModal
  isOpen={openStatus}
  user={selectedStatusUser}
  onClose={() => {
    setOpenStatus(false);
    setSelectedStatusUser(null);
  }}
  onConfirm={handleConfirmStatus}
/>

<UserRoleModal
  key={selectedRoleUser?.id || 'no-user'}
  isOpen={openRole}
  user={selectedRoleUser}
  isLoading={isRoleUpdating}
  onClose={() => {
    if (isRoleUpdating) return;
    setOpenRole(false);
    setSelectedRoleUser(null);
  }}
  onConfirm={handleConfirmRole}
/>

    </div>
  );
};

export default UserPage;