import { Component, Input, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';

export interface AdminActionModalData {
  title: string;
  message: string;
  type: 'block' | 'unblock' | 'reactivate' | 'approve' | 'reject' | 'delete' | 'reset' | 'update';
  showReasonField?: boolean;
  reasonPlaceholder?: string;
  confirmText?: string;
  cancelText?: string;
  confirmColor?: string;
}

@Component({
  selector: 'app-admin-action-modal',
  templateUrl: './admin-action-modal.component.html',
  styleUrls: ['./admin-action-modal.component.scss'],
  standalone: false,
})
export class AdminActionModalComponent implements OnInit {
  @Input() data!: AdminActionModalData;
  
  reason: string = '';
  
  constructor(private modalController: ModalController) {}

  ngOnInit() {
    // Set defaults
    if (!this.data.confirmText) {
      this.data.confirmText = this.getDefaultConfirmText();
    }
    if (!this.data.cancelText) {
      this.data.cancelText = 'Cancel';
    }
    if (!this.data.confirmColor) {
      this.data.confirmColor = this.getDefaultConfirmColor();
    }
  }

  getDefaultConfirmText(): string {
    const texts: { [key: string]: string } = {
      'block': 'Block User',
      'unblock': 'Unblock User',
      'reactivate': 'Reactivate Account',
      'approve': 'Approve',
      'reject': 'Reject',
      'delete': 'Delete',
      'reset': 'Reset Password',
      'update': 'Update'
    };
    return texts[this.data.type] || 'Confirm';
  }

  getDefaultConfirmColor(): string {
    const colors: { [key: string]: string } = {
      'block': 'danger',
      'unblock': 'success',
      'reactivate': 'success',
      'approve': 'success',
      'reject': 'danger',
      'delete': 'danger',
      'reset': 'warning',
      'update': 'primary'
    };
    return colors[this.data.type] || 'primary';
  }

  getIconName(): string {
    const icons: { [key: string]: string } = {
      'block': 'ban-outline',
      'unblock': 'checkmark-circle-outline',
      'reactivate': 'refresh-circle-outline',
      'approve': 'checkmark-circle-outline',
      'reject': 'close-circle-outline',
      'delete': 'trash-outline',
      'reset': 'key-outline',
      'update': 'create-outline'
    };
    return icons[this.data.type] || 'alert-circle-outline';
  }

  async confirm() {
    await this.modalController.dismiss({
      confirmed: true,
      reason: this.reason
    });
  }

  async cancel() {
    await this.modalController.dismiss({
      confirmed: false
    });
  }
}
