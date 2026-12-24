import { Navigate, Route, Routes } from 'react-router-dom'
import { HomePage } from './pages/HomePage'
import { ProductsPage } from './pages/ProductsPage'
import { OrdersPage } from './pages/OrdersPage'
import { CartPage } from './pages/CartPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { OrderSuccessPage } from './pages/OrderSuccessPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ProtectedRoute } from './components/ProtectedRoute'
import { DealerAccountStatusPage, DealerPendingPage } from './pages/RoleDashboardPage'
import { AdminLayout } from './components/AdminLayout'
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { AdminProductsPage } from './pages/admin/AdminProductsPage'
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage'
import { AdminDealersPage } from './pages/admin/AdminDealersPage'
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage'
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage'
import { DealerLayout } from './components/DealerLayout'
import { DealerDashboardPage } from './pages/dealer/DealerDashboardPage'
import { DealerProductsPage } from './pages/dealer/DealerProductsPage'
import { DealerCartPage } from './pages/dealer/DealerCartPage'
import { DealerOrdersPage } from './pages/dealer/DealerOrdersPage'
import { DealerProfilePage } from './pages/dealer/DealerProfilePage'
import { NotificationsPage } from './pages/NotificationsPage'
import { SiteHeader } from './components/SiteHeader'
import { SiteFooter } from './components/SiteFooter'

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/products" element={<ProductsPage />} />
      <Route path="/cart" element={<CartPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/order-success" element={<OrderSuccessPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/notifications" element={<CustomerNotificationsPage />} />
      </Route>
      <Route element={<ProtectedRoute roles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="inventory" element={<AdminInventoryPage />} />
          <Route path="dealers" element={<AdminDealersPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="notifications" element={<NotificationsPage testId="admin-notifications" />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['DEALER']} dealerStatus="APPROVED" />}>
        <Route path="/dealer" element={<DealerLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DealerDashboardPage />} />
          <Route path="products" element={<DealerProductsPage />} />
          <Route path="cart" element={<DealerCartPage />} />
          <Route path="orders" element={<DealerOrdersPage />} />
          <Route path="profile" element={<DealerProfilePage />} />
          <Route path="notifications" element={<NotificationsPage testId="dealer-notifications" />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute roles={['DEALER']} dealerStatus="PENDING" allowPendingConfirmation />}>
        <Route path="/dealer/pending-approval" element={<DealerPendingPage />} />
      </Route>
      <Route element={<ProtectedRoute roles={['DEALER']} />}>
        <Route path="/dealer/account-status" element={<DealerAccountStatusPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App

function CustomerNotificationsPage() {
  return <div className="min-h-screen bg-[#f6f8fb]"><SiteHeader /><main className="mx-auto min-h-[65vh] max-w-4xl px-5 py-10 sm:px-8"><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#f16a3b]">Account updates</p><h1 className="mb-6 mt-1 text-3xl font-extrabold text-[#17283d]">Notifications</h1><NotificationsPage testId="customer-notifications" /></main><SiteFooter /></div>
}
