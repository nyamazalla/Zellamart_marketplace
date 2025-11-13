import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { SupabaseService } from '../../services/supabase.service';
import { PdfService } from '../../services/pdf.service';
import { ToastController, LoadingController, AlertController } from '@ionic/angular';

type PeriodKey = 'today' | 'yesterday' | 'week' | 'month' | 'year';

@Component({
  selector: 'app-sales',
  templateUrl: './sales.page.html',
  styleUrls: ['./sales.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule]
})
export class SalesPage implements OnInit {
  period: PeriodKey = 'today';
  vendorId: string = '';
  vendorName: string = '';
  isLoading = false;
  sales: any[] = [];
  analytics: any = {};
  previousPeriodComparison: any = {};
  hasData = false;

  constructor(
    private supabaseService: SupabaseService,
    private pdfService: PdfService,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private alertController: AlertController,
    private sanitizer: DomSanitizer
  ) {}

  async ngOnInit() {
    try {
      const userData = localStorage.getItem('zellamart_user');
      if (userData) {
        try {
          const user = JSON.parse(userData);
          this.vendorId = user?.uid || '';
          this.vendorName = user?.firstName && user?.lastName 
            ? `${user.firstName} ${user.lastName}` 
            : user?.email || 'Vendor';
          
          if (!this.vendorId) {
            await this.showErrorToast('User data incomplete. Please log in again.');
            return;
          }
        } catch (parseError) {
          console.error('Error parsing user data:', parseError);
          await this.showErrorToast('Error reading user information. Please log in again.');
          return;
        }
      } else {
        await this.showErrorToast('No user data found. Please log in.');
        return;
      }
      await this.loadSales();
    } catch (error) {
      console.error('Error in ngOnInit:', error);
      await this.showErrorToast('Failed to initialize sales page.');
    }
  }
  
  private async showErrorToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color: 'danger'
    });
    await toast.present();
  }

  async loadSales() {
    if (!this.vendorId) {
      await this.showErrorToast('Vendor ID not found. Please log in again.');
      return;
    }
    
    this.isLoading = true;
    let loader: HTMLIonLoadingElement | null = null;
    
    try {
      loader = await this.loadingController.create({ message: 'Loading sales analytics...' });
      await loader.present();
      
      // Get orders from Supabase for the logged-in vendor
      const orders = await this.supabaseService.getOrdersByVendor(this.vendorId);
      
      if (!orders || !Array.isArray(orders)) {
        throw new Error('Invalid orders data received from server');
      }
      
      // Filter orders by period
      const periodOrders = this.filterOrdersByPeriod(orders);
      
      // Process sales data and analytics
      this.sales = periodOrders || [];
      this.analytics = this.calculateAnalytics(periodOrders);
      
      this.hasData = this.analytics.totalOrders > 0;
      
      // Load previous period for comparison
      await this.loadPreviousPeriodComparison();
      
    } catch (error: any) {
      console.error('Error loading sales:', error);
      this.hasData = false;
      this.sales = [];
      this.analytics = {
        totalOrders: 0,
        totalRevenue: 0,
        totalItemsSold: 0,
        averageOrderValue: 0,
        topProducts: [],
        salesByStatus: {},
        salesByDay: {},
        revenueByDay: {}
      };
      
      const errorMessage = error?.message || 'Failed to load sales data. Please check your connection.';
      await this.showErrorToast(errorMessage);
    } finally {
      this.isLoading = false;
      if (loader) {
        await loader.dismiss();
      }
    }
  }
  
  // Filter orders by selected period
  filterOrdersByPeriod(orders: any[]): any[] {
    if (!orders || !Array.isArray(orders)) {
      return [];
    }
    
    const now = new Date();
    let startDate: Date;
    
    switch (this.period) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'yesterday':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        startDate = new Date(0);
    }
    
    try {
      return orders.filter(order => {
        if (!order) return false;
        
        const orderDateStr = order.created_at || order.createdAt;
        if (!orderDateStr) return false;
        
        const orderDate = new Date(orderDateStr);
        if (isNaN(orderDate.getTime())) return false;
        
        return orderDate >= startDate && orderDate <= now;
      });
    } catch (error) {
      console.error('Error filtering orders by period:', error);
      return [];
    }
  }
  
  // Calculate analytics from orders
  calculateAnalytics(orders: any[]): any {
    if (!orders || !Array.isArray(orders)) {
      return {
        totalOrders: 0,
        totalRevenue: 0,
        totalItemsSold: 0,
        averageOrderValue: 0,
        topProducts: [],
        salesByStatus: {},
        salesByDay: {},
        revenueByDay: {}
      };
    }
    
    try {
      let totalItemsSold = 0;
      const totalRevenue = orders.reduce((sum, order) => {
        const orderTotal = order?.total || 0;
        return sum + (typeof orderTotal === 'number' ? orderTotal : 0);
      }, 0);
      
      const totalOrders = orders.length;
      const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
      
      // Get top products (from order items) and count items sold
      const productMap = new Map<string, { name: string; count: number; revenue: number }>();
      orders.forEach(order => {
        // Parse items if they're stored as JSON string
        let orderItems: any[] = [];
        if (order?.items) {
          if (typeof order.items === 'string') {
            try {
              orderItems = JSON.parse(order.items);
            } catch (e) {
              console.error('Error parsing order items JSON:', e);
              orderItems = [];
            }
          } else if (Array.isArray(order.items)) {
            orderItems = order.items;
          }
        }
        
        // Count items sold and process for top products
        orderItems.forEach((item: any) => {
          try {
            const quantity = parseInt(item?.quantity || item?.qty || 0) || 0;
            totalItemsSold += quantity;
            
            const key = item?.productId || item?.product_id || item?.id || item?.name || 'unknown';
            const existing = productMap.get(key) || { 
              name: item?.name || item?.productName || item?.product_name || 'Unknown', 
              count: 0, 
              revenue: 0 
            };
            existing.count += quantity;
            const price = parseFloat(item?.price || item?.unit_price || 0) || 0;
            existing.revenue += price * quantity;
            productMap.set(key, existing);
          } catch (itemError) {
            console.error('Error processing order item:', itemError);
          }
        });
      });
      
      const topProducts = Array.from(productMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);
      
      // Group by status
      const salesByStatus: { [key: string]: number } = {};
      orders.forEach(order => {
        if (order) {
          const status = order.status || 'unknown';
          salesByStatus[status] = (salesByStatus[status] || 0) + 1;
        }
      });
      
      // Group by day - track both order count and revenue
      const salesByDay: { [key: string]: number } = {};
      const revenueByDay: { [key: string]: number } = {};
      orders.forEach(order => {
        if (order) {
          try {
            const dateStr = order.created_at || order.createdAt;
            if (dateStr) {
              const date = new Date(dateStr);
              if (!isNaN(date.getTime())) {
                const dateKey = date.toISOString().split('T')[0];
                salesByDay[dateKey] = (salesByDay[dateKey] || 0) + 1;
                const orderTotal = order?.total || 0;
                revenueByDay[dateKey] = (revenueByDay[dateKey] || 0) + (typeof orderTotal === 'number' ? orderTotal : 0);
              }
            }
          } catch (dateError) {
            console.error('Error processing order date:', dateError);
          }
        }
      });
      
      return {
        totalOrders,
        totalRevenue,
        totalItemsSold,
        averageOrderValue,
        topProducts,
        salesByStatus,
        salesByDay,
        revenueByDay
      };
    } catch (error) {
      console.error('Error calculating analytics:', error);
      return {
        totalOrders: 0,
        totalRevenue: 0,
        totalItemsSold: 0,
        averageOrderValue: 0,
        topProducts: [],
        salesByStatus: {},
        salesByDay: {},
        revenueByDay: {}
      };
    }
  }

  // Helper methods for data access
  get totalOrders(): number {
    return this.analytics.totalOrders || 0;
  }

  get totalAmount(): number {
    return this.analytics.totalRevenue || 0;
  }

  get averageOrderValue(): number {
    return this.analytics.averageOrderValue || 0;
  }

  get topProducts(): any[] {
    return this.analytics.topProducts || [];
  }

  get salesByCategory(): any[] {
    return Object.entries(this.analytics.salesByStatus || {})
      .map(([status, count]) => ({ category: status, sales: count as number }))
      .sort((a, b) => (b.sales as number) - (a.sales as number));
  }

  get salesByDay(): any[] {
    return Object.entries(this.analytics.salesByDay || {})
      .map(([date, count]) => ({ date, sales: count }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }

  // Get revenue data by day for chart (better representation than just order count)
  get revenueByDay(): any[] {
    if (!this.analytics.revenueByDay) return [];
    return Object.entries(this.analytics.revenueByDay || {})
      .map(([date, revenue]) => ({ date, revenue: revenue as number }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }

  private async loadPreviousPeriodComparison() {
    try {
      // Get all orders from Supabase
      const orders = await this.supabaseService.getOrdersByVendor(this.vendorId);
      
      // Filter by previous period
      const previousPeriod = this.getPreviousPeriod();
      const tempPeriod = this.period;
      this.period = previousPeriod;
      const previousOrders = this.filterOrdersByPeriod(orders);
      this.period = tempPeriod;
      
      // Calculate previous period analytics
      const previousAnalytics = this.calculateAnalytics(previousOrders);
      
      this.previousPeriodComparison = {
        totalAmount: previousAnalytics.totalRevenue || 0,
        totalOrders: previousAnalytics.totalOrders || 0,
        totalAmountChange: this.totalAmount - (previousAnalytics.totalRevenue || 0),
        totalOrdersChange: this.totalOrders - (previousAnalytics.totalOrders || 0),
        totalAmountChangePercent: (previousAnalytics.totalRevenue || 0) > 0 ? 
          ((this.totalAmount - (previousAnalytics.totalRevenue || 0)) / (previousAnalytics.totalRevenue || 0)) * 100 : 0,
        totalOrdersChangePercent: (previousAnalytics.totalOrders || 0) > 0 ? 
          ((this.totalOrders - (previousAnalytics.totalOrders || 0)) / (previousAnalytics.totalOrders || 0)) * 100 : 0
      };
    } catch (error) {
      console.error('Error loading previous period comparison:', error);
    }
  }

  private getPreviousPeriod(): PeriodKey {
    switch (this.period) {
      case 'today': return 'yesterday';
      case 'yesterday': return 'week';
      case 'week': return 'month';
      case 'month': return 'year';
      case 'year': return 'year';
      default: return 'today';
    }
  }

  setPeriod(p: PeriodKey) {
    this.period = p;
    this.loadSales();
  }

  // Simple inline data for chart rendering - using revenue data for better visualization
  getChartPoints(): string {
    // Use revenue data if available, otherwise fall back to sales count
    const chartData = this.revenueByDay.length > 0 ? this.revenueByDay : this.salesByDay;
    if (!chartData.length) return '';
    
    const values = chartData.map((d: any) => d.revenue || d.sales || 0);
    const max = Math.max(...values, 1);
    const width = 400;
    const height = 200;
    const padding = 20;
    const stepX = (width - padding * 2) / Math.max(values.length - 1, 1);
    return values
      .map((v: number, i: number) => {
        const x = padding + i * stepX;
        const y = height - padding - ((v / max) * (height - padding * 2));
        return `${x},${y}`;
      })
      .join(' ');
  }

  // Get area points for filled chart (includes bottom corners)
  getChartAreaPoints(): string {
    const chartData = this.revenueByDay.length > 0 ? this.revenueByDay : this.salesByDay;
    if (!chartData.length) return '';
    const linePoints = this.getChartPoints();
    if (!linePoints) return '';
    const width = 400;
    const height = 200;
    const padding = 20;
    const firstPoint = linePoints.split(' ')[0];
    const lastPoint = linePoints.split(' ')[linePoints.split(' ').length - 1];
    const [firstX] = firstPoint.split(',').map(Number);
    const [lastX] = lastPoint.split(',').map(Number);
    const bottomY = height - padding;
    return `${firstX},${bottomY} ${linePoints} ${lastX},${bottomY}`;
  }

  // Get coordinates for data point circles
  getChartPointCoordinates(): Array<{ x: number; y: number }> {
    const chartData = this.revenueByDay.length > 0 ? this.revenueByDay : this.salesByDay;
    if (!chartData.length) return [];
    const values = chartData.map((d: any) => d.revenue || d.sales || 0);
    const max = Math.max(...values, 1);
    const width = 400;
    const height = 200;
    const padding = 20;
    const stepX = (width - padding * 2) / Math.max(values.length - 1, 1);
    return values.map((v: number, i: number) => {
      const x = padding + i * stepX;
      const y = height - padding - ((v / max) * (height - padding * 2));
      return { x, y };
    });
  }

  // Generate SVG circles for data points
  getChartDataPoints(): SafeHtml {
    const points = this.getChartPointCoordinates();
    if (!points || points.length === 0) return this.sanitizer.bypassSecurityTrustHtml('');
    const svgContent = points.map(point => 
      `<circle cx="${point.x}" cy="${point.y}" r="5" fill="#ffffff" stroke="#4facfe" stroke-width="2" />`
    ).join('');
    return this.sanitizer.bypassSecurityTrustHtml(svgContent);
  }

  // Format currency
  formatCurrency(amount: number): string {
    try {
      if (typeof amount !== 'number' || isNaN(amount)) {
        return 'LSL 0.00';
      }
      return `LSL ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    } catch (error) {
      console.error('Error formatting currency:', error);
      return 'LSL 0.00';
    }
  }

  // Format percentage
  formatPercentage(value: number): string {
    try {
      if (typeof value !== 'number' || isNaN(value)) {
        return '+0.0%';
      }
      const sign = value >= 0 ? '+' : '';
      return `${sign}${value.toFixed(1)}%`;
    } catch (error) {
      console.error('Error formatting percentage:', error);
      return '+0.0%';
    }
  }

  // Get change color class
  getChangeColorClass(value: number): string {
    return value >= 0 ? 'positive-change' : 'negative-change';
  }

  // Get status color for badges
  getStatusColor(status: string): string {
    const statusColors: { [key: string]: string } = {
      'pending': 'warning',
      'confirmed': 'primary',
      'processing': 'secondary',
      'shipped': 'tertiary',
      'delivered': 'success',
      'cancelled': 'danger',
      'refunded': 'medium'
    };
    return statusColors[status] || 'medium';
  }

  // Export sales report as PDF
  async exportReport() {
    if (!this.hasData) {
      const alert = await this.alertController.create({
        header: 'No Data Available',
        message: 'There is no sales data to export for the selected period.',
        buttons: ['OK']
      });
      await alert.present();
      return;
    }

    let loader: HTMLIonLoadingElement | null = null;

    try {
      loader = await this.loadingController.create({
        message: 'Generating PDF report...'
      });
      await loader.present();

      if (!this.pdfService) {
        throw new Error('PDF service not available');
      }

      const pdfBlob = await this.pdfService.generateSalesReport(
        this.analytics,
        this.period,
        this.vendorName || 'Vendor'
      );

      if (!pdfBlob) {
        throw new Error('Failed to generate PDF blob');
      }

      const filename = `sales-report-${this.period}-${new Date().toISOString().split('T')[0]}.pdf`;
      this.pdfService.downloadPdf(pdfBlob, filename);

      const toast = await this.toastController.create({
        message: 'Sales report exported successfully!',
        duration: 2000,
        color: 'success'
      });
      await toast.present();
    } catch (error: any) {
      console.error('Error exporting report:', error);
      const errorMessage = error?.message || 'Failed to export report. Please try again.';
      const toast = await this.toastController.create({
        message: errorMessage,
        duration: 3000,
        color: 'danger'
      });
      await toast.present();
    } finally {
      if (loader) {
        await loader.dismiss();
      }
    }
  }
}


