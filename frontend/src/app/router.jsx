import { Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

import AdminLayout from '../layouts/AdminLayout';
import MainLayout from '../layouts/MainLayout';
import { CartProvider } from '../features/cart/hooks/CartContext';
import AccountLayout from '../layouts/AccountLayout';
import {
  AddressPage,
  AdminNotificationPage,
  AIChatAdminPage,
  AdminOrderPage,
  AdminPaymentPage,
  AuditLogPage,
  BannerPage,
  BrandPage,
  CartPage,
  CategoryPage,
  ChangePasswordPage,
  ChatAdminPage,
  CheckoutPage,
  CouponPage,
  CustomerHome,
  DashBoardPage,
  FlashSaleAdminPage,
  FlashSalePage,
  FlashSaleVariantPage,
  ForgotPasswordPage,
  HelpPage,
  HomePage,
  InventoryPage,
  LoginPage,
  MyOrdersPage,
  NotificationPage,
  OrderDetailPage,
  OrderSuccessPage,
  PaymentReturnPage,
  PrivacyPage,
  ProductDetail,
  ProductPage,
  ProfilePage,
  RefundPolicyPage,
  RegisterPage,
  ResetPasswordPage,
  ReturnManagementPage,
  RolePermissionPage,
  ReturnPage,
  ReviewAdminPage,
  ShippingPolicyPage,
  StoreSettingPage,
  TermsPage,
  UserPage,
  VerifyEmailPage
} from './routePages';

const renderPage = Page => (
  <Suspense
    fallback={
      <div
        className="flex min-h-[40vh] items-center justify-center text-sm text-gray-500"
        role="status"
        aria-live="polite"
      >
        Đang tải trang...
      </div>
    }
  >
    <Page />
  </Suspense>
);

const renderAdminPage = Page => (
  <ProtectedRoute roles={['Admin']}>
    {renderPage(Page)}
  </ProtectedRoute>
);

const renderPermissionPage = (Page, permission) => (
  <ProtectedRoute permissions={[permission]}>
    {renderPage(Page)}
  </ProtectedRoute>
);

export const router = createBrowserRouter([
  {
    path: '/',
   element: (
      <CartProvider>
        <MainLayout />
      </CartProvider>
    ),
    children: [
      {
        index: true, 
        element: renderPage(HomePage),
      },
      {
        path: 'products', 
        element: renderPage(CustomerHome),
      },
       {
        path: 'flashSales', 
        element: renderPage(FlashSalePage),
      },
      {
        path: "/product/:slug",
        element: renderPage(ProductDetail)
      },
      {
        path: 'cart',
        element: renderPage(CartPage)
      },
      {
        path: 'notifications',
        element: renderPage(NotificationPage)
      },
      {
        path: 'checkout',
        element: (
          <ProtectedRoute>
            {renderPage(CheckoutPage)}
          </ProtectedRoute>
        )
      },
      {
        path: 'checkout/success',
        element: (
          <ProtectedRoute>
            {renderPage(OrderSuccessPage)}
          </ProtectedRoute>
        )
      },
      {
      path: '/payment/return',
      element: renderPage(PaymentReturnPage)
      },

      {
        path: 'account',
        element: (
          <ProtectedRoute>
            <AccountLayout />
          </ProtectedRoute>
        ), 
        children: [
          {
            path: 'profile', 
            element: renderPage(ProfilePage)
          },
          {
            path: 'addresses', 
            element: renderPage(AddressPage)
          },
          {
            path: 'orders', 
            element: renderPage(MyOrdersPage)
          },
          {
            path: 'orders/:id', 
            element: renderPage(OrderDetailPage)
          },
          {
            path: 'returns',
            element: renderPage(ReturnPage)
          }
        ]
      }, 
       {
            path: 'help', 
            element: renderPage(HelpPage)
          },
           {
            path: 'shipping-policy', 
            element: renderPage(ShippingPolicyPage)
          },
           {
            path: 'refund-policy', 
            element: renderPage(RefundPolicyPage)
          },
           {
            path: '/privacy', 
            element: renderPage(PrivacyPage)
          },
           {
            path: 'terms', 
            element: renderPage(TermsPage)
          },
    ]
  },

  {
    path: '/login',
    element: renderPage(LoginPage),
  },

  {
    path: '/register',
    element: renderPage(RegisterPage),
  },
 {
    path: '/verify-email',
    element: renderPage(VerifyEmailPage),
  },
  {
    path: '/forgot-password',
    element: renderPage(ForgotPasswordPage),
  },

  {
  path: '/reset-password',
  element: renderPage(ResetPasswordPage)
  },

  {
    path: '/admin',
    element: (
      <ProtectedRoute roles={['Admin', 'Staff']}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: 'dashboard',
        element: renderPermissionPage(
          DashBoardPage,
          'dashboard.read'
        ),
      },
     {
      path: "change-password",
      element: renderPage(ChangePasswordPage)
      },
      {
       path: 'categories',
        element: renderPermissionPage(
          CategoryPage,
          'categories.read'
        ),
        },
        {
       path: 'brands',
        element: renderPermissionPage(
          BrandPage,
          'brands.read'
        ),
        },
         {
       path: 'products',
        element: renderPermissionPage(
          ProductPage,
          'products.read'
        ),
        },
        {
         path: 'coupons',
        element: renderAdminPage(CouponPage),
        },
        {
        path: 'flashSales',
        element: renderPermissionPage(
          FlashSaleAdminPage,
          'flash_sales.read'
        ),
        },
        {
        path: 'flashSales/:flashSaleId/variants',
        element: renderPermissionPage(
          FlashSaleVariantPage,
          'flash_sales.read'
        )
        },
       {
        path: 'sales',
        children: [
          {
            path: 'orders',
            element: renderPermissionPage(
              AdminOrderPage,
              'orders.read'
            )
          },
          {
            path: 'payments',
            element: renderPermissionPage(
              AdminPaymentPage,
              'payments.read'
            )
          },
          {
            path: 'returns',
            element: renderPermissionPage(
              ReturnManagementPage,
              'returns.read'
            )
          }
        ]
      },

       {
        path: 'users',
        element: renderAdminPage(UserPage),
        },
        {
        path: 'role-permissions',
        element: (
          <ProtectedRoute roles={['Admin']}>
            {renderPage(RolePermissionPage)}
          </ProtectedRoute>
        ),
        },
        {
        path: 'reviews',
        element: renderPermissionPage(
          ReviewAdminPage,
          'reviews.read'
        ),
        },
         {
        path: 'inventory',
         element: renderPermissionPage(
           InventoryPage,
           'inventory.read'
         ),
        },
        {
        path: 'notifications',
        element: (
          <ProtectedRoute roles={['Admin', 'Staff']}>
            {renderPage(AdminNotificationPage)}
          </ProtectedRoute>
        ),
        },
        {
        path: 'chat',
        element: renderPermissionPage(
          ChatAdminPage,
          'chat.read'
        ),
        },
          {
          path: 'ai-chat',
          element: renderAdminPage(AIChatAdminPage),
          },

        {
        path: 'audit-logs',
        element: renderAdminPage(AuditLogPage),
        },

      {
        path: 'settings',
        children: [
          {
            path: 'store',
            element: renderAdminPage(StoreSettingPage)
          },
           {
            path: 'banners',
            element: renderAdminPage(BannerPage)
          },
          
        ]
      }
    ],
  },
]);