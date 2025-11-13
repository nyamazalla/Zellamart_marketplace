import { Component, Input, OnInit } from '@angular/core';
import { ModalController, AlertController } from '@ionic/angular';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

export interface UserManagementModalData {
  user: any;
  userType: 'vendor' | 'user';
}

export interface UserManagementResult {
  action: 'block' | 'unblock' | 'activate' | 'reactivate' | 'deactivate' | 'warn' | 'role_change' | 'reset_password' | 'view_details';
  reason?: string;
  newRole?: string;
  warningMessage?: string;
}

@Component({
  selector: 'app-user-management-modal',
  templateUrl: './user-management-modal.component.html',
  styleUrls: ['./user-management-modal.component.scss'],
  standalone: false,
})
export class UserManagementModalComponent implements OnInit {
  @Input() data!: UserManagementModalData;
  
  warnForm: FormGroup;
  roleForm: FormGroup;
  activeTab: 'actions' | 'details' | 'activity' = 'actions';
  
  warningLevels = [
    { value: 'low', label: 'Low - Friendly Reminder', icon: 'information-circle-outline', color: 'primary' },
    { value: 'medium', label: 'Medium - Formal Warning', icon: 'warning-outline', color: 'warning' },
    { value: 'high', label: 'High - Serious Warning', icon: 'alert-circle-outline', color: 'danger' }
  ];

  roles = [
    { value: 'customer', label: 'Customer', icon: 'person-outline', color: 'primary' },
    { value: 'vendor', label: 'Vendor', icon: 'storefront-outline', color: 'success' },
    { value: 'admin', label: 'Admin', icon: 'shield-checkmark-outline', color: 'danger' }
  ];

  constructor(
    private modalController: ModalController,
    private alertController: AlertController,
    private formBuilder: FormBuilder
  ) {
    this.warnForm = this.formBuilder.group({
      level: ['medium', Validators.required],
      message: ['', Validators.required],
      notifyEmail: [true]
    });

    this.roleForm = this.formBuilder.group({
      newRole: [this.data?.user?.role || 'customer', Validators.required],
      reason: ['']
    });
  }

  ngOnInit() {
    if (this.data?.user) {
      this.roleForm.patchValue({
        newRole: this.data.user.role || 'customer'
      });
    }
  }

  get user() {
    return this.data?.user || {};
  }

  get userType() {
    return this.data?.userType || 'user';
  }

  get userName() {
    return this.user.displayname || 
           `${this.user.firstname || ''} ${this.user.lastname || ''}`.trim() || 
           this.user.email || 
           'User';
  }

  get userEmail() {
    return this.user.email || '';
  }

  get isActive() {
    return this.user.isactive !== false;
  }

  get isBlocked() {
    return this.user.accountstatus === 'blocked';
  }

  get isDeactivated() {
    return this.user.accountstatus === 'deactivated';
  }

  get accountStatus() {
    if (this.isBlocked) return 'blocked';
    if (this.isDeactivated) return 'deactivated';
    return 'active';
  }

  get currentRole() {
    return this.user.role || 'customer';
  }

  async handleAction(action: 'block' | 'unblock' | 'activate' | 'reactivate' | 'deactivate' | 'warn' | 'role_change' | 'reset_password' | 'view_details') {
    switch (action) {
      case 'block':
        await this.handleBlock();
        break;
      case 'unblock':
        await this.handleUnblock();
        break;
      case 'activate':
        await this.handleActivate();
        break;
      case 'reactivate':
        await this.handleReactivate();
        break;
      case 'deactivate':
        await this.handleDeactivate();
        break;
      case 'warn':
        await this.showWarnForm();
        break;
      case 'role_change':
        await this.showRoleChangeForm();
        break;
      case 'reset_password':
        await this.handleResetPassword();
        break;
      case 'view_details':
        await this.modalController.dismiss({ action: 'view_details' });
        break;
    }
  }

  async handleBlock() {
    const alert = await this.alertController.create({
      header: 'Block User',
      message: `Are you sure you want to block ${this.userName}?`,
      inputs: [
        {
          name: 'reason',
          type: 'textarea',
          placeholder: 'Reason for blocking (optional)',
          attributes: {
            rows: 3
          }
        }
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Block',
          handler: (data) => {
            this.modalController.dismiss({
              action: 'block',
              reason: data.reason || ''
            });
          }
        }
      ]
    });
    await alert.present();
  }

  async handleUnblock() {
    const alert = await this.alertController.create({
      header: 'Unblock User',
      message: `Are you sure you want to unblock ${this.userName}?`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Unblock',
          handler: () => {
            this.modalController.dismiss({ action: 'unblock' });
          }
        }
      ]
    });
    await alert.present();
  }

  async handleActivate() {
    this.modalController.dismiss({ action: 'activate' });
  }

  async handleReactivate() {
    const alert = await this.alertController.create({
      header: 'Reactivate User',
      message: `Are you sure you want to reactivate ${this.userName}?`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Reactivate',
          handler: () => {
            this.modalController.dismiss({ action: 'reactivate' });
          }
        }
      ]
    });
    await alert.present();
  }

  async handleDeactivate() {
    const alert = await this.alertController.create({
      header: 'Deactivate User',
      message: `Are you sure you want to deactivate ${this.userName}?`,
      inputs: [
        {
          name: 'reason',
          type: 'textarea',
          placeholder: 'Reason for deactivation (optional)',
          attributes: {
            rows: 3
          }
        }
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Deactivate',
          handler: (data) => {
            this.modalController.dismiss({
              action: 'deactivate',
              reason: data.reason || ''
            });
          }
        }
      ]
    });
    await alert.present();
  }

  async showWarnForm() {
    this.activeTab = 'actions';
    // Form is shown in template, just scroll to it
    setTimeout(() => {
      const warnSection = document.querySelector('.warn-form-section');
      if (warnSection) {
        warnSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  }

  async sendWarning() {
    if (this.warnForm.valid) {
      await this.modalController.dismiss({
        action: 'warn',
        warningLevel: this.warnForm.value.level,
        warningMessage: this.warnForm.value.message,
        notifyEmail: this.warnForm.value.notifyEmail
      });
    }
  }

  async showRoleChangeForm() {
    this.activeTab = 'actions';
    setTimeout(() => {
      const roleSection = document.querySelector('.role-change-section');
      if (roleSection) {
        roleSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  }

  async changeRole() {
    if (this.roleForm.valid && this.roleForm.value.newRole !== this.currentRole) {
      const alert = await this.alertController.create({
        header: 'Confirm Role Change',
        message: `Change ${this.userName}'s role from ${this.currentRole} to ${this.roleForm.value.newRole}?`,
        buttons: [
          { text: 'Cancel', role: 'cancel' },
          {
            text: 'Change',
            handler: () => {
              this.modalController.dismiss({
                action: 'role_change',
                newRole: this.roleForm.value.newRole,
                reason: this.roleForm.value.reason || ''
              });
            }
          }
        ]
      });
      await alert.present();
    }
  }

  async handleResetPassword() {
    const alert = await this.alertController.create({
      header: 'Reset Password',
      message: `Send a password reset link to ${this.userEmail}?`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Send Reset Link',
          handler: () => {
            this.modalController.dismiss({ action: 'reset_password' });
          }
        }
      ]
    });
    await alert.present();
  }

  cancel() {
    this.modalController.dismiss({ action: 'cancel' });
  }

  formatCurrency(amount: number): string {
    return `LSL ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  formatDate(date: string | Date): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }
}

