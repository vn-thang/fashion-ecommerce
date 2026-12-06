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
    element: <AdminLayout />,
    children: [
      {
        path: 'dashboard',
        element: renderPage(DashBoardPage),
      },
     {
      path: "change-password",
      element: renderPage(ChangePasswordPage)
      },
      {
       path: 'categories',
        element: renderPage(CategoryPage),
        },
        {
       path: 'brands',
        element: renderPage(BrandPage),
        },
         {
       path: 'products',
        element: renderPage(ProductPage),
        },
        {
         path: 'coupons',
        element: renderPage(CouponPage),
        },
        {
        path: 'flashSales',
        element: renderPage(FlashSaleAdminPage),
        },
        {
        path: 'flashSales/:flashSaleId/variants',
        element: renderPage(FlashSaleVariantPage)
        },
       {
        path: 'sales',
        children: [
          {
            path: 'orders',
            element: renderPage(AdminOrderPage)
          },
          {
            path: 'payments',
            element: renderPage(AdminPaymentPage)
          },
          {
            path: 'returns',
            element: renderPage(ReturnManagementPage)
          }
        ]
      },

       {
        path: 'users',
        element: renderPage(UserPage),
        },
        {
        path: 'reviews',
        element: renderPage(ReviewAdminPage),
        },
         {
        path: 'inventory',
        element: renderPage(InventoryPage),
        },
        {
        path: 'notifications',
        element: renderPage(AdminNotificationPage),
        },
        {
        path: 'chat',
        element: renderPage(ChatAdminPage),
        },

        {
        path: 'audit-logs',
        element: renderPage(AuditLogPage),
        },

      {
        path: 'settings',
        children: [
          {
            path: 'store',
            element: renderPage(StoreSettingPage)
          },
           {
            path: 'banners',
            element: renderPage(BannerPage)
          },
          
        ]
      }
    ],
  },
]);