import { Component, OnInit } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { AdminService } from '../../../services/admin.service';

@Component({
  selector: 'app-admin-settings',
  templateUrl: './admin-settings.page.html',
  styleUrls: ['./admin-settings.page.scss'],
  standalone: false,
})
export class AdminSettingsPage implements OnInit {
  settings = {
    categories: ['Fashion', 'Food', 'Vehicles', 'Electronics', 'Home', 'Toys', 'Entertainment', 'Other'],
    deliveryFee: 50,
    freeDeliveryThreshold: 1000,
    commissionRate: 5,
    paymentGateways: ['Mobile Money', 'Bank Transfer', 'Cash on Delivery'],
    currency: 'LSL'
  };

  newCategory = '';
  isLoading = false;

  constructor(
    private adminService: AdminService,
    private toastController: ToastController
  ) {}

  ngOnInit() {
    this.loadSettings();
  }

  async loadSettings() {
    // In production, load from database
    // For now, use defaults
  }

  async saveSettings() {
    this.isLoading = true;
    try {
      // In production, save to database
      await this.presentToast('Settings saved successfully', 'success');
    } catch (error) {
      await this.presentToast('Failed to save settings', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  addCategory() {
    if (this.newCategory && !this.settings.categories.includes(this.newCategory)) {
      this.settings.categories.push(this.newCategory);
      this.newCategory = '';
    }
  }

  removeCategory(category: string) {
    const index = this.settings.categories.indexOf(category);
    if (index > -1) {
      this.settings.categories.splice(index, 1);
    }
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

