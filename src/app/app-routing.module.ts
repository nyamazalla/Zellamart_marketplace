import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: 'home',
    loadChildren: () => import('./home/home.module').then( m => m.HomePageModule)
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadChildren: () => import('./pages/auth/login/login.module').then( m => m.LoginPageModule)
  },
  {
    path: 'register',
    loadChildren: () => import('./pages/auth/register/register.module').then( m => m.RegisterPageModule)
  },
  {
    path: 'dashboard',
    loadChildren: () => import('./pages/dashboard/dashboard.module').then( m => m.DashboardPageModule)
  },
  {
    path: 'sales',
    loadChildren: () => import('./pages/sales/sales.module').then( m => m.SalesPageModule)
  },
  {
    path: 'transactions',
    loadChildren: () => import('./pages/transactions/transactions.module').then( m => m.TransactionsPageModule)
  },
  {
    path: 'transaction-details/:id',
    loadChildren: () => import('./pages/transaction-details/transaction-details.module').then( m => m.TransactionDetailsPageModule)
  },
  {
    path: 'settings',
    loadChildren: () => import('./pages/settings/settings.module').then( m => m.SettingsPageModule)
  },
  {
    path: 'feedback',
    loadChildren: () => import('./pages/feedback/feedback.module').then( m => m.FeedbackPageModule)
  },
  {
    path: 'community-chat',
    loadChildren: () => import('./pages/community-chat/community-chat.module').then( m => m.CommunityChatPageModule)
  },
  {
    path: 'product-details',
    loadChildren: () => import('./pages/product-details/product-details.module').then( m => m.ProductDetailsPageModule)
  },
  {
    path: 'cartlist',
    loadChildren: () => import('./pages/cartlist/cartlist.module').then( m => m.CartlistPageModule)
  },
  {
    path: 'checkout',
    loadChildren: () => import('./pages/checkout/checkout.module').then( m => m.CheckoutPageModule)
  },
  {
    path: 'success',
    loadChildren: () => import('./pages/success/success.module').then( m => m.SuccessPageModule)
  },
  {
    path: 'orders',
    loadChildren: () => import('./pages/orders/orders.module').then( m => m.OrdersPageModule)
  },
  {
    path: 'orders-for-buyer',
    loadChildren: () => import('./pages/orders-for-buyer/orders-for-buyer.module').then( m => m.OrdersForBuyerPageModule)
  },
  {
    path: 'history',
    loadChildren: () => import('./pages/history/history.module').then( m => m.HistoryPageModule)
  },
  {
    path: 'account',
    loadChildren: () => import('./pages/account/account.module').then( m => m.AccountPageModule)
  },
  {
    path: 'signup',
    loadChildren: () => import('./pages/auth/signup/signup.module').then( m => m.SignupPageModule)
  },
  {
    path: 'signup-group2',
    loadChildren: () => import('./pages/auth/signup-group2/signup-group2.module').then( m => m.SignupGroup2PageModule)
  },
  {
    path: 'all-products',
    loadChildren: () => import('./pages/all-products/all-products.module').then( m => m.AllProductsPageModule)
  },
  {
    path: 'manage-products',
    loadChildren: () => import('./pages/manage-products/manage-products.module').then( m => m.ManageProductsPageModule)
  },
  {
    path: 'cart-chekout',
    loadChildren: () => import('./pages/cart-chekout/cart-chekout.module').then( m => m.CartChekoutPageModule)
  },
  {
    path: 'vendors',
    loadChildren: () => import('./pages/vendors/vendors.module').then( m => m.VendorsPageModule)
  },
  // {
  //   path: 'vendor-details',
  //   loadChildren: () => import('./pages/vendor-details/vendor-details.module').then( m => m.VendorDetailsPageModule)
  // },
  {
    path: 'vendor-details/:id',
    loadChildren: () => import('./pages/vendor-details/vendor-details.module').then(m => m.VendorDetailsPageModule)
  }
,  
  {
    path: 'all-vendors',
    loadChildren: () => import('./pages/all-vendors/all-vendors.module').then( m => m.AllVendorsPageModule)
  },
  {
    path: 'messages',
    loadChildren: () => import('./pages/messages/messages.module').then( m => m.MessagesPageModule)
  },
  {
    path: 'conversation/:id',
    loadChildren: () => import('./pages/conversation/conversation.module').then( m => m.ConversationPageModule)
  },
  {
    path: 'ai-chatbot',
    loadChildren: () => import('./pages/ai-chatbot/ai-chatbot.module').then( m => m.AIChatbotPageModule)
  },
  {
    path: 'notifications',
    loadChildren: () => import('./pages/notifications/notifications.module').then( m => m.NotificationsPageModule)
  },
  // Admin Routes
  {
    path: 'admin/admin-dashboard',
    loadChildren: () => import('./pages/admin/admin-dashboard/admin-dashboard.module').then( m => m.AdminDashboardPageModule)
  },
  {
    path: 'admin/admin-vendors',
    loadChildren: () => import('./pages/admin/admin-vendors/admin-vendors.module').then( m => m.AdminVendorsPageModule)
  },
  {
    path: 'admin/admin-products',
    loadChildren: () => import('./pages/admin/admin-products/admin-products.module').then( m => m.AdminProductsPageModule)
  },
  {
    path: 'admin/admin-orders',
    loadChildren: () => import('./pages/admin/admin-orders/admin-orders.module').then( m => m.AdminOrdersPageModule)
  },
  {
    path: 'admin/admin-users',
    loadChildren: () => import('./pages/admin/admin-users/admin-users.module').then( m => m.AdminUsersPageModule)
  },
  {
    path: 'admin/admin-reports',
    loadChildren: () => import('./pages/admin/admin-reports/admin-reports.module').then( m => m.AdminReportsPageModule)
  },
  {
    path: 'admin/admin-feedback',
    loadChildren: () => import('./pages/admin/admin-feedback/admin-feedback.module').then( m => m.AdminFeedbackPageModule)
  },
  {
    path: 'admin/admin-settings',
    loadChildren: () => import('./pages/admin/admin-settings/admin-settings.module').then( m => m.AdminSettingsPageModule)
  },
  {
    path: 'admin/admin-security',
    loadChildren: () => import('./pages/admin/admin-security/admin-security.module').then( m => m.AdminSecurityPageModule)
  },
  {
    path: 'admin/admin-alerted-users',
    loadChildren: () => import('./pages/admin/admin-alerted-users/admin-alerted-users.module').then( m => m.AdminAlertedUsersPageModule)
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
