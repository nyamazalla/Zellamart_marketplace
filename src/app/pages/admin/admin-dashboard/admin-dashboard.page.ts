import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController } from '@ionic/angular';
import { AdminService, AdminStats } from '../../../services/admin.service';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.page.html',
  styleUrls: ['./admin-dashboard.page.scss'],
  standalone: false,
})
export class AdminDashboardPage implements OnInit {
  stats: AdminStats | null = null;
  isLoading = false;
  currentUser: any = null;

  // Growth metrics
  growthMetrics = {
    users: 0,
    orders: 0,
    revenue: 0,
    products: 0
  };

  // Recent activity
  recentActivity: any[] = [];

  constructor(
    private adminService: AdminService,
    private authService: AuthService,
    public router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController
  ) {}

  async ngOnInit() {
    await this.checkAdminAccess();
    await this.loadDashboardData();
  }

  async checkAdminAccess() {
    // Get user from localStorage or auth service
    const storedUser = localStorage.getItem('zellamart_user');
    if (storedUser) {
      const user = JSON.parse(storedUser);
      if (user.role !== 'admin') {
        await this.presentToast('Access denied. Admin privileges required.', 'danger');
        this.router.navigate(['/dashboard']);
        return;
      }
      this.currentUser = user;
    } else {
      await this.presentToast('Please login to continue', 'warning');
      this.router.navigate(['/login']);
    }
  }

  async loadDashboardData() {
    this.isLoading = true;
    try {
      this.stats = await this.adminService.getAdminStats();
      
      // Calculate growth metrics (simplified - in production, compare with previous period)
      if (this.stats) {
        this.growthMetrics = {
          users: 12, // Placeholder - calculate from actual data
          orders: 8,
          revenue: 15,
          products: 5
        };
      }

      // Load recent activity
      await this.loadRecentActivity();
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      await this.presentToast('Failed to load dashboard data', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  async loadRecentActivity() {
    try {
      // Get recent orders - sort by newest first and take maximum 2
      const orders = await this.adminService.getAllOrdersForManagement();
      const recentOrders = orders
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .slice(0, 2)
        .map(order => ({
          type: 'order',
          icon: 'bag-check-outline',
          color: 'primary',
          title: `New order #${order.order_number}`,
          description: `Amount: LSL ${Number(order.total || 0).toLocaleString()}`,
          date: order.created_at,
          route: ['/admin/admin-orders']
        }));

      // Get recent products - sort by newest first and take maximum 2
      const products = await this.adminService.getAllProductsForManagement();
      const recentProducts = products
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .slice(0, 2)
        .map(product => ({
          type: 'product',
          icon: 'cube-outline',
          color: 'success',
          title: `New product: ${product.name}`,
          description: `Added by ${product.vendorName}`,
          date: product.createdAt,
          route: ['/admin/admin-products']
        }));

      // Combine and sort by date (newest first) - should be maximum 4 items (2 orders + 2 products)
      this.recentActivity = [...recentOrders, ...recentProducts]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    } catch (error) {
      console.error('Error loading recent activity:', error);
    }
  }

  async refreshDashboard(event?: any) {
    await this.loadDashboardData();
    if (event) {
      event.target.complete();
    }
  }

  navigateTo(page: string) {
    this.router.navigate([`/admin/${page}`]);
  }

  formatCurrency(amount: number): string {
    return `LSL ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  formatDate(date: string | Date): string {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  }

  getAbsoluteValue(num: number): number {
    return Math.abs(num);
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'top'
    });
    await toast.present();
  }
}

