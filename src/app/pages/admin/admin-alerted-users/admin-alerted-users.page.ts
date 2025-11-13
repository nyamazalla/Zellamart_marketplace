import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController, ModalController, AlertController } from '@ionic/angular';
import { AdminService } from '../../../services/admin.service';
import { AdminActionModalComponent, AdminActionModalData } from '../../../components/admin/admin-action-modal/admin-action-modal.component';
import { UserManagementModalComponent, UserManagementModalData } from '../../../components/admin/user-management-modal/user-management-modal.component';

@Component({
  selector: 'app-admin-alerted-users',
  templateUrl: './admin-alerted-users.page.html',
  styleUrls: ['./admin-alerted-users.page.scss'],
  standalone: false,
})
export class AdminAlertedUsersPage implements OnInit {
  alertedUsers: any[] = [];
  filteredUsers: any[] = [];
  isLoading = false;
  searchTerm = '';
  filterType: 'all' | 'warned' | 'reported' = 'all';

  constructor(
    private adminService: AdminService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private modalController: ModalController,
    private alertController: AlertController
  ) {}

  async ngOnInit() {
    await this.loadAlertedUsers();
  }

  async loadAlertedUsers() {
    this.isLoading = true;
    try {
      this.alertedUsers = await this.adminService.getAlertedUsers();
      this.filterUsers();
    } catch (error) {
      console.error('Error loading alerted users:', error);
      await this.presentToast('Failed to load alerted users', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  filterUsers() {
    this.filteredUsers = this.alertedUsers.filter(user => {
      const matchesSearch = !this.searchTerm || 
        `${user.firstname} ${user.lastname} ${user.displayname} ${user.email}`
          .toLowerCase().includes(this.searchTerm.toLowerCase());
      
      const matchesType = this.filterType === 'all' || 
        (this.filterType === 'warned' && (user.alertTypes?.includes('warned') || user.alertType === 'warned')) ||
        (this.filterType === 'reported' && (user.alertTypes?.includes('reported') || user.alertType === 'reported'));
      
      return matchesSearch && matchesType;
    });
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value;
    this.filterUsers();
  }

  onFilterChange(event: any) {
    this.filterType = event.detail.value;
    this.filterUsers();
  }

  getAlertTypeIcon(alertTypes: string[] | string): string {
    const types = Array.isArray(alertTypes) ? alertTypes : [alertTypes];
    if (types.includes('reported')) return 'flag-outline';
    if (types.includes('warned')) return 'warning-outline';
    return 'alert-circle-outline';
  }

  getAlertTypeColor(alertTypes: string[] | string): string {
    const types = Array.isArray(alertTypes) ? alertTypes : [alertTypes];
    if (types.includes('reported')) return 'danger';
    if (types.includes('warned')) return 'warning';
    return 'medium';
  }

  getAlertTypeLabel(alertTypes: string[] | string): string {
    const types = Array.isArray(alertTypes) ? alertTypes : [alertTypes];
    if (types.length > 1) return 'Warned & Reported';
    if (types.includes('reported')) return 'Reported';
    if (types.includes('warned')) return 'Warned';
    return 'Alerted';
  }

  async blockUser(user: any) {
    const modal = await this.modalController.create({
      component: AdminActionModalComponent,
      componentProps: {
        data: {
          title: 'Block User',
          message: `Are you sure you want to block ${user.displayname || (user.firstname + ' ' + user.lastname)}?`,
          type: 'block',
          showReasonField: true,
          reasonPlaceholder: 'Reason for blocking (optional)'
        }
      }
    });

    await modal.present();
    const { data } = await modal.onWillDismiss();

    if (data?.confirmed) {
      const loading = await this.loadingController.create({
        message: 'Blocking user...'
      });
      await loading.present();

      const success = await this.adminService.blockUser(user.id, data.reason);

      await loading.dismiss();

      if (success) {
        await this.presentToast('User blocked successfully', 'success');
        await this.loadAlertedUsers();
      } else {
        await this.presentToast('Failed to block user', 'danger');
      }
    }
  }

  async deactivateUser(user: any) {
    const modal = await this.modalController.create({
      component: AdminActionModalComponent,
      componentProps: {
        data: {
          title: 'Deactivate User',
          message: `Are you sure you want to deactivate ${user.displayname || (user.firstname + ' ' + user.lastname)}?`,
          type: 'update',
          showReasonField: true,
          reasonPlaceholder: 'Reason for deactivation (optional)',
          confirmText: 'Deactivate',
          confirmColor: 'warning'
        }
      }
    });

    await modal.present();
    const { data } = await modal.onWillDismiss();

    if (data?.confirmed) {
      const loading = await this.loadingController.create({
        message: 'Deactivating user...'
      });
      await loading.present();

      const success = await this.adminService.deactivateUser(user.id, data.reason);

      await loading.dismiss();

      if (success) {
        await this.presentToast('User deactivated successfully', 'success');
        await this.loadAlertedUsers();
      } else {
        await this.presentToast('Failed to deactivate user', 'danger');
      }
    }
  }

  async viewUserDetails(user: any) {
    const modal = await this.modalController.create({
      component: UserManagementModalComponent,
      componentProps: {
        data: {
          user: user,
          userType: user.role === 'vendor' ? 'vendor' : 'user'
        }
      },
      breakpoints: [0, 0.5, 0.75, 0.9, 1],
      initialBreakpoint: 0.9
    });

    await modal.present();
    const { data } = await modal.onWillDismiss();

    if (data && data.action && data.action !== 'cancel' && data.action !== 'view_details') {
      await this.handleUserManagementAction(user, data);
    }
  }

  async handleUserManagementAction(user: any, result: any) {
    const loading = await this.loadingController.create({
      message: 'Processing...'
    });
    await loading.present();

    try {
      let success = false;
      let message = '';

      switch (result.action) {
        case 'block':
          success = await this.adminService.blockUser(user.id, result.reason);
          message = success ? 'User blocked successfully' : 'Failed to block user';
          break;
        case 'unblock':
          success = await this.adminService.unblockUser(user.id);
          message = success ? 'User unblocked successfully' : 'Failed to unblock user';
          break;
        case 'activate':
        case 'reactivate':
          success = await this.adminService.reactivateUser(user.id);
          message = success ? 'User reactivated successfully' : 'Failed to reactivate user';
          break;
        case 'deactivate':
          success = await this.adminService.deactivateUser(user.id, result.reason);
          message = success ? 'User deactivated successfully' : 'Failed to deactivate user';
          break;
        case 'warn':
          message = 'Warning sent successfully';
          success = true;
          break;
      }

      await loading.dismiss();
      await this.presentToast(message, success ? 'success' : 'danger');
      
      if (success) {
        await this.loadAlertedUsers();
      }
    } catch (error) {
      await loading.dismiss();
      await this.presentToast('An error occurred', 'danger');
      console.error('Error handling user management action:', error);
    }
  }

  formatDate(date: string | Date): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async refresh(event?: any) {
    await this.loadAlertedUsers();
    if (event) {
      event.target.complete();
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
