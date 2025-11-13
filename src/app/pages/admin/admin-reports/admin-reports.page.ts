import { Component, OnInit } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { AdminService } from '../../../services/admin.service';

@Component({
  selector: 'app-admin-reports',
  templateUrl: './admin-reports.page.html',
  styleUrls: ['./admin-reports.page.scss'],
  standalone: false,
})
export class AdminReportsPage implements OnInit {
  analytics: any = null;
  selectedPeriod: 'day' | 'week' | 'month' | 'year' = 'month';
  isLoading = false;
  totalRevenue: number = 0;

  constructor(
    private adminService: AdminService,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.loadAnalytics();
  }

  async loadAnalytics() {
    this.isLoading = true;
    try {
      this.analytics = await this.adminService.getAnalyticsData(this.selectedPeriod);
      // Calculate total revenue from orders
      if (this.analytics && this.analytics.orders) {
        this.totalRevenue = this.analytics.orders.reduce((sum: number, o: any) => {
          return sum + (Number(o.total) || 0);
        }, 0);
      }
    } catch (error) {
      console.error('Error loading analytics:', error);
      await this.presentToast('Failed to load analytics', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  async onPeriodChange(event: any) {
    this.selectedPeriod = event.detail.value;
    await this.loadAnalytics();
  }

  formatCurrency(amount: number): string {
    return `LSL ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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

