import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import Button from '../../../../shared/components/Button/index';
import Pagination from '../../../../shared/components/Pagination/index';

import NotificationList from '../../components/NotificationList';
import NotificationDetailModal from '../../components/NotificationDetailModal';
import { useNotification } from '../../hooks/useNotification';
import { getNotificationDestination } from '../../utils/notificationNavigation';
import { useAuth } from '../../../auth/store/authContext';

const CATEGORIES = [
  { value: 'all', label: 'Tất cả' },
  { value: 'orders', label: 'Đơn hàng' },
  { value: 'payments', label: 'Thanh toán' },
  { value: 'inventory', label: 'Tồn kho' },
  { value: 'reviews', label: 'Đánh giá' },
  { value: 'returns', label: 'Đổi trả' },
  { value: 'chat', label: 'Chat hỗ trợ' }
];

const AdminNotificationPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    loading,
    notifications,
    unreadCount,
    pagination,
    filters,
    markAsRead,
    markAllAsRead,
    handlePageChange,
    handleCategoryChange
  } = useNotification();

  const [selectedNotification, setSelectedNotification] =
    useState(null);

  const handleOpenNotification = notification => {
    setSelectedNotification(notification);
  };

  const handleCloseModal = () => {
    setSelectedNotification(null);
  };

  const handleNavigateToDestination = () => {
    const destination = getNotificationDestination(
      selectedNotification,
      user?.role
    );

    if (!destination) {
      return;
    }

    handleCloseModal();
    navigate(destination);
  };

  return (
    <>
      <div className="mx-auto max-w-[1000px] space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Thông báo vận hành
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Theo dõi thông báo đơn hàng, thanh toán, kho, đổi trả và đánh giá.
            </p>
          </div>

          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={markAllAsRead}
            >
              Đọc tất cả
            </Button>
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex gap-2 overflow-x-auto border-b border-gray-100 px-5 py-3">
            {CATEGORIES.map(category => (
              <button
                key={category.value}
                type="button"
                onClick={() =>
                  handleCategoryChange(category.value)
                }
                aria-pressed={filters.category === category.value}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filters.category === category.value
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-indigo-50 hover:text-indigo-600'
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-gray-800">
                Tất cả thông báo
              </h2>

              <p className="mt-0.5 text-xs text-gray-500">
                {unreadCount > 0
                  ? `${unreadCount} thông báo chưa đọc`
                  : 'Bạn đã đọc tất cả thông báo'}
              </p>
            </div>

            <div className="flex h-9 min-w-9 items-center justify-center rounded-full bg-indigo-50 px-3 text-sm font-bold text-indigo-600">
              {pagination.totalItems}
            </div>
          </div>

          <NotificationList
            notifications={notifications}
            loading={loading}
            onRead={markAsRead}
            onOpen={handleOpenNotification}
          />

          <Pagination
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      </div>

      {/* Notification detail */}
      <NotificationDetailModal
        notification={selectedNotification}
        onClose={handleCloseModal}
        onNavigate={
          getNotificationDestination(
            selectedNotification,
            user?.role
          )
            ? handleNavigateToDestination
            : null
        }
      />
    </>
  );
};

export default AdminNotificationPage;