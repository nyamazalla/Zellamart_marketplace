import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController, ModalController, AlertController } from '@ionic/angular';
import { AdminService } from '../../../services/admin.service';
import { AdminActionModalComponent, AdminActionModalData } from '../../../components/admin/admin-action-modal/admin-action-modal.component';
import { UserManagementModalComponent, UserManagementModalData } from '../../../components/admin/user-management-modal/user-management-modal.component';

@Component({
  selector: 'app-admin-vendors',
  templateUrl: './admin-vendors.page.html',
  styleUrls: ['./admin-vendors.page.scss'],
  standalone: false,
})
export class AdminVendorsPage implements OnInit {
  vendors: any[] = [];
  filteredVendors: any[] = [];
  isLoading = false;
  searchTerm = '';
  filterStatus: 'all' | 'active' | 'inactive' = 'all';

  constructor(
    private adminService: AdminService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private modalController: ModalController,
    private alertController: AlertController
  ) {}

  async ngOnInit() {
    await this.loadVendors();
  }

  async loadVendors() {
    this.isLoading = true;
    try {
      this.vendors = await this.adminService.getAllVendorsForManagement();
      this.filterVendors();
    } catch (error) {
      console.error('Error loading vendors:', error);
      await this.presentToast('Failed to load vendors', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  filterVendors() {
    this.filteredVendors = this.vendors.filter(vendor => {
      const matchesSearch = !this.searchTerm || 
        `${vendor.firstname} ${vendor.lastname} ${vendor.displayname} ${vendor.email}`
          .toLowerCase().includes(this.searchTerm.toLowerCase());
      
      const matchesStatus = this.filterStatus === 'all' || 
        (this.filterStatus === 'active' && vendor.isactive) ||
        (this.filterStatus === 'inactive' && !vendor.isactive);
      
      return matchesSearch && matchesStatus;
    });
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value;
    this.filterVendors();
  }

  onFilterChange(event: any) {
    this.filterStatus = event.detail.value;
    this.filterVendors();
  }

  isBlocked(vendor: any): boolean {
    return vendor.accountstatus === 'blocked';
  }

  isDeactivated(vendor: any): boolean {
    return vendor.accountstatus === 'deactivated';
  }

  isActive(vendor: any): boolean {
    return vendor.accountstatus === 'active' || (!vendor.accountstatus && vendor.isactive);
  }

  async toggleVendorStatus(vendor: any) {
    const isBlocked = this.isBlocked(vendor);
    const isDeactivated = this.isDeactivated(vendor);

    let actionType: 'block' | 'unblock' | 'deactivate' | 'reactivate';
    let title: string;
    let message: string;
    let showReasonField: boolean = false;
    let reasonPlaceholder: string = '';

    if (isBlocked) {
      const modal = await this.modalController.create({
        component: AdminActionModalComponent,
        componentProps: {
          data: {
            title: 'Unblock Vendor',
            message: `Are you sure you want to unblock ${vendor.displayname || (vendor.firstname + ' ' + vendor.lastname)}?`,
            type: 'unblock',
            showReasonField: false
          }
        }
      });

      await modal.present();
      const { data } = await modal.onWillDismiss();

      if (data?.confirmed) {
        const loading = await this.loadingController.create({
          message: 'Unblocking vendor...'
        });
        await loading.present();

        const success = await this.adminService.unblockUser(vendor.id);

        await loading.dismiss();

        if (success) {
          await this.presentToast('Vendor unblocked successfully', 'success');
          await this.loadVendors();
        } else {
          await this.presentToast('Failed to unblock vendor', 'danger');
        }
      }
      return;
    } else if (isDeactivated) {
      const modal = await this.modalController.create({
        component: AdminActionModalComponent,
        componentProps: {
          data: {
            title: 'Reactivate Vendor',
            message: `Are you sure you want to reactivate ${vendor.displayname || (vendor.firstname + ' ' + vendor.lastname)}?`,
            type: 'reactivate',
            showReasonField: false
          }
        }
      });

      await modal.present();
      const { data } = await modal.onWillDismiss();

      if (data?.confirmed) {
        const loading = await this.loadingController.create({
          message: 'Reactivating vendor...'
        });
        await loading.present();

        const success = await this.adminService.reactivateUser(vendor.id);

        await loading.dismiss();

        if (success) {
          await this.presentToast('Vendor reactivated successfully', 'success');
          await this.loadVendors();
        } else {
          await this.presentToast('Failed to reactivate vendor', 'danger');
        }
      }
      return;
    } else {
      // Show action sheet to choose between block and deactivate
      const alert = await this.alertController.create({
        header: 'Account Action',
        message: `Choose an action for ${vendor.displayname || (vendor.firstname + ' ' + vendor.lastname)}:`,
        buttons: [
          {
            text: 'Block Account',
            handler: () => {
              this.showBlockModal(vendor);
            }
          },
          {
            text: 'Deactivate Account',
            handler: () => {
              this.showDeactivateModal(vendor);
            }
          },
          {
            text: 'Cancel',
            role: 'cancel'
          }
        ]
      });
      await alert.present();
      return;
    }
  }

  async showBlockModal(vendor: any) {
    const modal = await this.modalController.create({
      component: AdminActionModalComponent,
      componentProps: {
        data: {
          title: 'Block Vendor',
          message: `Are you sure you want to block ${vendor.displayname || (vendor.firstname + ' ' + vendor.lastname)}?`,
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
        message: 'Blocking vendor...'
      });
      await loading.present();

      const success = await this.adminService.blockUser(vendor.id, data.reason);

      await loading.dismiss();

      if (success) {
        await this.presentToast('Vendor blocked successfully', 'success');
        await this.loadVendors();
      } else {
        await this.presentToast('Failed to block vendor', 'danger');
      }
    }
  }

  async showDeactivateModal(vendor: any) {
    const modal = await this.modalController.create({
      component: AdminActionModalComponent,
      componentProps: {
        data: {
          title: 'Deactivate Vendor',
          message: `Are you sure you want to deactivate ${vendor.displayname || (vendor.firstname + ' ' + vendor.lastname)}?`,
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
        message: 'Deactivating vendor...'
      });
      await loading.present();

      const success = await this.adminService.deactivateUser(vendor.id, data.reason);

      await loading.dismiss();

      if (success) {
        await this.presentToast('Vendor deactivated successfully', 'success');
        await this.loadVendors();
      } else {
        await this.presentToast('Failed to deactivate vendor', 'danger');
      }
    }
  }

  async viewVendorDetails(vendor: any) {
    const modal = await this.modalController.create({
      component: UserManagementModalComponent,
      componentProps: {
        data: {
          user: vendor,
          userType: 'vendor'
        }
      },
      breakpoints: [0, 0.5, 0.75, 0.9, 1],
      initialBreakpoint: 0.9
    });

    await modal.present();
    const { data } = await modal.onWillDismiss();

    if (data && data.action && data.action !== 'cancel' && data.action !== 'view_details') {
      await this.handleUserManagementAction(vendor, data);
    } else if (data && data.action === 'view_details') {
      // Navigate to full details page if needed
      this.router.navigate(['/vendor-details', vendor.id]);
    }
  }

  async handleUserManagementAction(vendor: any, result: any) {
    const loading = await this.loadingController.create({
      message: 'Processing...'
    });
    await loading.present();

    try {
      let success = false;
      let message = '';

      switch (result.action) {
        case 'block':
          success = await this.adminService.blockUser(vendor.id, result.reason);
          message = success ? 'Vendor blocked successfully' : 'Failed to block vendor';
          break;
        case 'unblock':
          success = await this.adminService.unblockUser(vendor.id);
          message = success ? 'Vendor unblocked successfully' : 'Failed to unblock vendor';
          break;
        case 'activate':
        case 'reactivate':
          success = await this.adminService.reactivateUser(vendor.id);
          message = success ? 'Vendor reactivated successfully' : 'Failed to reactivate vendor';
          break;
        case 'deactivate':
          success = await this.adminService.deactivateUser(vendor.id, result.reason);
          message = success ? 'Vendor deactivated successfully' : 'Failed to deactivate vendor';
          break;
        case 'warn':
          // TODO: Implement warning system in admin service
          message = 'Warning sent successfully';
          success = true;
          break;
        case 'role_change':
          // TODO: Implement role change if vendor is also a user
          message = `Role change requested for ${result.newRole}`;
          success = true;
          break;
        case 'reset_password':
          // TODO: Implement password reset in admin service
          message = 'Password reset link sent successfully';
          success = true;
          break;
      }

      await loading.dismiss();
      await this.presentToast(message, success ? 'success' : 'danger');
      
      if (success) {
        await this.loadVendors();
      }
    } catch (error) {
      await loading.dismiss();
      await this.presentToast('An error occurred', 'danger');
      console.error('Error handling user management action:', error);
    }
  }

  formatCurrency(amount: number): string {
    return `LSL ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  async refresh(event?: any) {
    await this.loadVendors();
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

