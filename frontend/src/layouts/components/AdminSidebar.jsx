import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '../../features/auth/store/authContext';

const AdminSidebar = ({ isOpen, onClose }) => {
  const location = useLocation();
  const { user, hasPermission } = useAuth();
  const [openMenu, setOpenMenu] = useState('settings');

  const menuItems = [
    {
      title: 'Tổng quan',
      path: '/admin/dashboard',
      icon: '📊',
      permission: 'dashboard.read',
    },
    {
      title: 'Hỗ trợ khách hàng',
      path: '/admin/chat',
      icon: '💬',
      permission: 'chat.read',
    },
    {
      title: 'Quản lý AI Chat',
      path: '/admin/ai-chat',
      icon: '🤖',
      adminOnly: true,
    },
    {
      title: 'Quản lý Danh mục',
      path: '/admin/categories',
      icon: '📁',
      permission: 'categories.read',
    },
    {
      title: 'Quản lý Thương hiệu',
      path: '/admin/brands',
      icon: '⭐',
      permission: 'brands.read',
    },
    {
      title: 'Quản lý Sản phẩm',
      path: '/admin/products',
      icon: '📦',
      permission: 'products.read',
    },
    {
      title: 'Giảm giá & KM',
      icon: '🏷️',
      permission: 'flash_sales.read',
      children: [
        {
          title: 'Mã giảm giá',
          path: '/admin/coupons',
          adminOnly: true,
        },
        {
          title: 'Flash Sale',
          path: '/admin/flashSales',
          permission: 'flash_sales.read',
        },
      ],
    },
    {
      title: 'Quản lý bán hàng',
      icon: '🧾',
      permission: 'orders.read',
      children: [
        {
          title: 'Đơn hàng',
          path: '/admin/sales/orders',
          permission: 'orders.read',
        },
        {
          title: 'Thanh toán',
          path: '/admin/sales/payments',
          permission: 'payments.read',
        },
         {
          title: 'Trả hàng',
          path: '/admin/sales/returns',
          permission: 'returns.read',
        },
      ],
    },
    {
      title: 'Quản lý kho',
      path: '/admin/inventory',
      icon: '🏬',
      permission: 'inventory.read',
    },
    {
      title: 'Quản lý người dùng',
      path: '/admin/users',
      icon: '👥',
      adminOnly: true,
    },
    {
      title: 'Phân quyền',
      path: '/admin/role-permissions',
      icon: '🔐',
      adminOnly: true,
    },
    {
      title: 'Quản lý đánh giá',
      path: '/admin/reviews',
      icon: '⭐',
      permission: 'reviews.read',
    },
    {
      title: 'Nhật ký hệ thống',
      path: '/admin/audit-logs',
      icon: '📋',
      adminOnly: true,
    },
    {
      title: 'Cài đặt',
      icon: '⚙️',
      adminOnly: true,
      children: [
        {
          title: 'Thông tin cửa hàng',
          path: '/admin/settings/store',
        },
        {
          title: 'Banner',
          path: '/admin/settings/banners',
        },
      ],
    },
  ];

  const visibleMenuItems = menuItems
    .filter(item =>
      item.adminOnly
        ? user?.role?.toLowerCase() === 'admin'
        : !item.permission || hasPermission(item.permission)
    )
    .map(item => {
      if (!item.children) {
        return item;
      }

      return {
        ...item,
        children: item.children.filter(child =>
          child.adminOnly
            ? user?.role?.toLowerCase() === 'admin'
            : !child.permission ||
              hasPermission(child.permission)
        )
      };
    })
    .filter(item =>
      !item.children || item.children.length > 0
    );

  const handleLinkClick = () => {
    if (onClose) {
      onClose();
    }
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity lg:hidden ${
          isOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
      />

      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-64 flex-col bg-[#1e2738] text-gray-300 shadow-xl transition-transform duration-300 lg:z-20 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-gray-700/50 p-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-lg font-bold text-white shadow-md ring-2 ring-indigo-500/30">
              {(user?.fullName || user?.username || 'A')
                .charAt(0)
                .toUpperCase()}
            </div>

            <div className="min-w-0">
              <h3 className="truncate text-xs font-bold tracking-wide text-white">
                {user?.fullName || user?.username || 'Admin'}
              </h3>

              <div className="mt-1 flex items-center gap-1.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                </span>

                <span className="truncate text-[10px] font-medium uppercase tracking-wider text-emerald-400">
                  Đang hoạt động
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white lg:hidden"
            aria-label="Đóng menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="custom-scrollbar flex-1 overflow-y-auto py-6">
          <ul className="space-y-1 px-2.5">
            {visibleMenuItems.map(item => {
              if (item.children) {
                const isOpen = openMenu === item.title;

                const hasActiveChild = item.children.some(child =>
                  location.pathname.startsWith(child.path)
                );

                return (
                  <li key={item.title}>
                    <button
                      onClick={() =>
                        setOpenMenu(isOpen ? '' : item.title)
                      }
                     className={`group flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-medium transition-all duration-200 ${
                        hasActiveChild
                          ? 'border-indigo-500/20 bg-indigo-500/10 text-indigo-400'
                          : 'border-transparent text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="shrink-0 text-lg">
                          {item.icon}
                        </span>

                        <span className="truncate">
                          {item.title}
                        </span>
                      </div>

                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
                          hasActiveChild
                            ? 'bg-indigo-500/15 text-indigo-400'
                            : 'text-gray-500 group-hover:text-gray-300'
                        }`}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className={`h-4 w-4 transition-transform duration-300 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        >
                          <path
                            fillRule="evenodd"
                            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l1.06 1.04-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01-.02-1.06z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </div>
                    </button>

                    {isOpen && (
                      <ul className="relative ml-5 mt-1.5 space-y-0.5 border-l border-gray-700 pl-4">
                        {item.children.map(child => {
                          const active =
                            location.pathname === child.path;

                          return (
                            <li key={child.path}>
                              <Link
                                to={child.path}
                                onClick={handleLinkClick}
                                className={`relative flex items-center rounded-lg px-4 py-2 text-xs transition-all duration-200 before:absolute before:-left-[21px] before:top-1/2 before:h-px before:w-3 before:bg-gray-700 ${
                                  active
                                    ? 'bg-indigo-500/10 font-medium text-indigo-400'
                                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                                }`}
                              >
                                {child.title}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              }

              const isActive =
                location.pathname === item.path ||
                location.pathname.startsWith(item.path + '/');

              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={handleLinkClick}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-xs font-medium transition-all duration-200 ${
                      isActive
                        ? 'border-indigo-500/20 bg-indigo-500/10 text-indigo-400 shadow-sm'
                        : 'border-transparent text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                    }`}
                  >
                    <span
                      className={`shrink-0 text-lg ${
                        isActive ? 'scale-110' : ''
                      }`}
                    >
                      {item.icon}
                    </span>

                    <span className="truncate">
                      {item.title}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
};

export default AdminSidebar;