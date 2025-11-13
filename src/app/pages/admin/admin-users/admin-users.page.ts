import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController, ModalController, AlertController } from '@ionic/angular';
import { AdminService } from '../../../services/admin.service';
import { AdminActionModalComponent } from '../../../components/admin/admin-action-modal/admin-action-modal.component';

@Component({
  selector: 'app-admin-users',
  templateUrl: './admin-users.page.html',
  styleUrls: ['./admin-users.page.scss'],
  standalone: false,
})
export class AdminUsersPage implements OnInit {
  users: any[] = [];
  filteredUsers: any[] = [];
  isLoading = false;
  searchTerm = '';
  filterRole: 'all' | 'customer' | 'vendor' | 'admin' = 'all';

  constructor(
    private adminService: AdminService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private modalController: ModalController,
    private alertController: AlertController
  ) {}

  async ngOnInit() {
    await this.loadUsers();
  }

  async loadUsers() {
    this.isLoading = true;
    try {
      this.users = await this.adminService.getAllUsersForManagement();
      this.filterUsers();
    } catch (error) {
      console.error('Error loading users:', error);
      await this.presentToast('Failed to load users', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  filterUsers() {
    this.filteredUsers = this.users.filter(user => {
      const matchesSearch = !this.searchTerm || 
        `${user.firstname} ${user.lastname} ${user.displayname} ${user.email}`
          .toLowerCase().includes(this.searchTerm.toLowerCase());
      
      const matchesRole = this.filterRole === 'all' || 
        user.role === this.filterRole;
      
      return matchesSearch && matchesRole;
    });
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value;
    this.filterUsers();
  }

  onFilterChange(event: any) {
    this.filterRole = event.detail.value;
    this.filterUsers();
  }

  async toggleUserStatus(user: any) {
    const modal = await this.modalController.create({
      component: AdminActionModalComponent,
      componentProps: {
        data: {
          title: user.isactive ? 'Block User' : 'Activate User',
          message: `Are you sure you want to ${user.isactive ? 'block' : 'activate'} ${user.displayname || user.email}?`,
          type: user.isactive ? 'block' : 'unblock',
          showReasonField: user.isactive,
          reasonPlaceholder: 'Reason for blocking (optional)'
        }
      }
    });

    await modal.present();
    const { data } = await modal.onWillDismiss();

    if (data?.confirmed) {
      const loading = await this.loadingController.create({
        message: `${user.isactive ? 'Blocking' : 'Activating'} user...`
      });
      await loading.present();

      const success = await this.adminService.updateUserStatus(
        user.id,
        !user.isactive
      );

      await loading.dismiss();

      if (success) {
        await this.presentToast(`User ${user.isactive ? 'blocked' : 'activated'} successfully`, 'success');
        await this.loadUsers();
      } else {
        await this.presentToast(`Failed to ${user.isactive ? 'block' : 'activate'} user`, 'danger');
      }
    }
  }

  async showRoleSelection(user: any) {
    // Only allow changing to customer (buyer) or admin
    const availableRoles = [
      { value: 'customer', label: 'Customer (Buyer)', icon: 'person-outline', color: 'primary' },
      { value: 'admin', label: 'Admin', icon: 'shield-checkmark-outline', color: 'danger' }
    ];

    // Filter out current role
    const selectableRoles = availableRoles.filter(role => role.value !== user.role);

    if (selectableRoles.length === 0) {
      await this.presentToast('No other roles available for this user', 'warning');
      return;
    }

    // Create alert with role selection buttons
    const alert = await this.alertController.create({
      header: 'Change User Role',
      subHeader: `Select a new role for ${user.displayname || user.email}`,
      message: `Current role: ${user.role.charAt(0).toUpperCase() + user.role.slice(1)}`,
      buttons: [
        ...selectableRoles.map(role => ({
          text: role.label,
          handler: () => {
            // Show confirmation modal after a brief delay
            setTimeout(() => {
              this.confirmRoleChange(user, role.value);
            }, 100);
            return true; // Allow alert to close
          }
        })),
        {
          text: 'Cancel',
          role: 'cancel',
          cssClass: 'alert-button-cancel'
        }
      ],
      cssClass: 'role-selection-alert'
    });

    await alert.present();
  }

  async confirmRoleChange(user: any, newRole: string) {
    const modal = await this.modalController.create({
      component: AdminActionModalComponent,
      componentProps: {
        data: {
          title: 'Update User Role',
          message: `Are you sure you want to change ${user.displayname || user.email}'s role from <strong>${user.role.charAt(0).toUpperCase() + user.role.slice(1)}</strong> to <strong>${newRole.charAt(0).toUpperCase() + newRole.slice(1)}</strong>?`,
          type: 'update',
          showReasonField: false,
          confirmText: 'Update Role',
          confirmColor: 'primary'
        }
      }
    });

    await modal.present();
    const { data } = await modal.onWillDismiss();

    if (data?.confirmed) {
      const loading = await this.loadingController.create({
        message: 'Updating role...',
        spinner: 'crescent'
      });
      await loading.present();

      try {
        const success = await this.adminService.updateUserRole(user.id, newRole);
        await loading.dismiss();

        if (success) {
          await this.presentToast(`User role updated to ${newRole} successfully`, 'success');
          await this.loadUsers();
        } else {
          await this.presentToast('Failed to update user role', 'danger');
        }
      } catch (error) {
        await loading.dismiss();
        await this.presentToast('An error occurred while updating role', 'danger');
      }
    }
  }

  getRoleColor(role: string): string {
    const colors: { [key: string]: string } = {
      'admin': 'danger',
      'vendor': 'success',
      'customer': 'primary',
      'moderator': 'warning'
    };
    return colors[role] || 'medium';
  }

  formatCurrency(amount: number): string {
    return `LSL ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  async refresh(event?: any) {
    await this.loadUsers();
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

