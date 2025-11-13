import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController, AlertController, ModalController, ActionSheetController } from '@ionic/angular';
import { AdminService } from '../../../services/admin.service';
import { SupabaseService } from '../../../services/supabase.service';

@Component({
  selector: 'app-admin-orders',
  templateUrl: './admin-orders.page.html',
  styleUrls: ['./admin-orders.page.scss'],
  standalone: false,
})
export class AdminOrdersPage implements OnInit {
  orders: any[] = [];
  filteredOrders: any[] = [];
  isLoading = false;
  searchTerm = '';
  filterStatus: 'all' | 'confirmed' | 'processing' | 'collected' | 'delivered' | 'refunded' = 'all';

  constructor(
    private adminService: AdminService,
    private supabaseService: SupabaseService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private alertController: AlertController,
    private actionSheetController: ActionSheetController
  ) {}

  async ngOnInit() {
    await this.loadOrders();
  }

  async loadOrders() {
    this.isLoading = true;
    try {
      this.orders = await this.adminService.getAllOrdersForManagement();
      this.filterOrders();
    } catch (error) {
      console.error('Error loading orders:', error);
      await this.presentToast('Failed to load orders', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  filterOrders() {
    this.filteredOrders = this.orders.filter(order => {
      const matchesSearch = !this.searchTerm || 
        `${order.order_number} ${order.customer?.email || ''} ${order.vendor?.displayname || ''}`
          .toLowerCase().includes(this.searchTerm.toLowerCase());
      
      const matchesStatus = this.filterStatus === 'all' || 
        order.status === this.filterStatus;
      
      return matchesSearch && matchesStatus;
    });
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value;
    this.filterOrders();
  }

  onFilterChange(event: any) {
    this.filterStatus = event.detail.value;
    this.filterOrders();
  }

  async updateOrderStatus(order: any, newStatus: string) {
    const loading = await this.loadingController.create({
      message: 'Updating order status...'
    });
    await loading.present();

    try {
      await this.supabaseService.updateOrderStatus(order.id, newStatus, `Order status updated to ${newStatus}`);
      await this.presentToast('Order status updated successfully', 'success');
      await this.loadOrders();
    } catch (error) {
      console.error('Error updating order status:', error);
      await this.presentToast('Failed to update order status', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  canChangeStatus(status: string): boolean {
    // Final statuses that cannot be changed
    const finalStatuses = ['refunded', 'collected', 'delivered'];
    return !finalStatuses.includes(status.toLowerCase());
  }

  async showStatusUpdateOptions(order: any) {
    const canChange = this.canChangeStatus(order.status);
    const buttons: any[] = [];

    // Status update options (only if status can be changed)
    if (canChange) {
      buttons.push(
        {
          text: 'Confirmed',
          icon: 'checkmark-circle-outline',
          handler: () => {
            this.updateOrderStatus(order, 'confirmed');
          },
          cssClass: order.status === 'confirmed' ? 'selected-status' : 'status-option'
        },
        {
          text: 'Processing',
          icon: 'settings-outline',
          handler: () => {
            this.updateOrderStatus(order, 'processing');
          },
          cssClass: order.status === 'processing' ? 'selected-status' : 'status-option'
        },
        {
          text: 'Collected',
          icon: 'cube-outline',
          handler: () => {
            this.updateOrderStatus(order, 'collected');
          },
          cssClass: 'status-option final-status'
        },
        {
          text: 'Delivered',
          icon: 'checkmark-done-circle-outline',
          handler: () => {
            this.updateOrderStatus(order, 'delivered');
          },
          cssClass: 'status-option final-status'
        }
      );
    } else {
      // Show informational message for final statuses
      buttons.push({
        text: `Status: ${order.status.toUpperCase()} (Final)`,
        icon: 'lock-closed-outline',
        cssClass: 'final-status-info',
        handler: () => {
          return false; // Don't dismiss
        }
      });
    }

    // Add divider before actions
    buttons.push({
      text: '',
      role: 'separator',
      cssClass: 'action-separator'
    });

    // Action options (always available, except refund if already refunded)
    if (order.status !== 'refunded') {
      buttons.push({
        text: 'Refund Order',
        icon: 'cash-outline',
        handler: () => {
          this.refundOrder(order);
        },
        cssClass: 'action-option refund-action'
      });
    }
    
    buttons.push({
      text: 'Delete Order',
      icon: 'trash-outline',
      handler: () => {
        this.deleteOrder(order);
      },
      cssClass: 'action-option delete-action'
    });

    // Close button
    buttons.push({
      text: 'Close',
      icon: 'close',
      role: 'cancel',
      cssClass: 'close-button'
    });

    const actionSheet = await this.actionSheetController.create({
      header: `Order #${order.order_number}`,
      subHeader: `Status: ${order.status.toUpperCase()}${canChange ? '' : ' (Final - Cannot be changed)'}`,
      cssClass: 'admin-order-actions',
      buttons: buttons
    });
    
    await actionSheet.present();
  }

  async cancelOrder(order: any) {
    const alert = await this.alertController.create({
      header: 'Cancel Order',
      subHeader: `Order #${order.order_number}`,
      message: 'Are you sure you want to cancel this order? Please provide a reason.',
      inputs: [
        {
          name: 'reason',
          type: 'textarea',
          placeholder: 'Cancellation reason (required)',
          attributes: {
            required: true
          }
        }
      ],
      buttons: [
        {
          text: 'Keep Order',
          role: 'cancel'
        },
        {
          text: 'Cancel Order',
          role: 'destructive',
          handler: async (data) => {
            if (!data.reason || data.reason.trim() === '') {
              await this.presentToast('Please provide a cancellation reason', 'warning');
              return false;
            }
            
            const loading = await this.loadingController.create({
              message: 'Cancelling order...'
            });
            await loading.present();

            try {
              await this.supabaseService.cancelOrder(order.id, data.reason);
              await this.presentToast('Order cancelled successfully', 'success');
              await this.loadOrders();
            } catch (error) {
              console.error('Error cancelling order:', error);
              await this.presentToast('Failed to cancel order', 'danger');
            } finally {
              await loading.dismiss();
            }
            
            return true;
          }
        }
      ]
    });
    await alert.present();
  }

  async refundOrder(order: any) {
    const alert = await this.alertController.create({
      header: 'Refund Order',
      subHeader: `Order #${order.order_number}`,
      message: `Are you sure you want to refund this order? The amount of ${this.formatCurrency(order.total || 0)} will be refunded to the customer. This action cannot be undone.`,
      inputs: [
        {
          name: 'reason',
          type: 'textarea',
          placeholder: 'Refund reason (optional)',
          attributes: {
            maxlength: 500
          }
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Process Refund',
          role: 'destructive',
          cssClass: 'refund-button',
          handler: async (data) => {
            const loading = await this.loadingController.create({
              message: 'Processing refund...'
            });
            await loading.present();

            try {
              // Update order status to refunded
              await this.supabaseService.updateOrderStatus(order.id, 'refunded', data.reason || 'Order refunded by admin');
              
              // Update payment status to refunded
              await this.supabaseService.updatePaymentStatus(order.id, 'refunded');
              
              await this.presentToast('Order refunded successfully', 'success');
              await this.loadOrders();
            } catch (error) {
              console.error('Error refunding order:', error);
              await this.presentToast('Failed to process refund', 'danger');
            } finally {
              await loading.dismiss();
            }
            
            return true;
          }
        }
      ]
    });
    await alert.present();
  }

  async deleteOrder(order: any) {
    const alert = await this.alertController.create({
      header: 'Delete Order',
      subHeader: `Order #${order.order_number}`,
      message: `Are you sure you want to permanently delete this order? This action cannot be undone and all order data will be lost.`,
      buttons: [
        {
          text: 'Keep Order',
          role: 'cancel'
        },
        {
          text: 'Delete Order',
          role: 'destructive',
          cssClass: 'delete-button',
          handler: async () => {
            // Double confirmation for deletion
            const confirmAlert = await this.alertController.create({
              header: 'Final Confirmation',
              message: 'This is your last chance to cancel. The order will be permanently deleted. Are you absolutely sure?',
              buttons: [
                {
                  text: 'Cancel',
                  role: 'cancel'
                },
                {
                  text: 'Yes, Delete Permanently',
                  role: 'destructive',
                  handler: async () => {
                    const loading = await this.loadingController.create({
                      message: 'Deleting order...'
                    });
                    await loading.present();

                    try {
                      const success = await this.supabaseService.deleteOrder(order.id);
                      if (success) {
                        await this.presentToast('Order deleted successfully', 'success');
                        await this.loadOrders();
                      } else {
                        await this.presentToast('Failed to delete order', 'danger');
                      }
                    } catch (error) {
                      console.error('Error deleting order:', error);
                      await this.presentToast('Failed to delete order', 'danger');
                    } finally {
                      await loading.dismiss();
                    }
                    
                    return true;
                  }
                }
              ]
            });
            await confirmAlert.present();
            return true;
          }
        }
      ]
    });
    await alert.present();
  }

  viewOrderDetails(order: any) {
    // this.router.navigate(['/transaction-details', order.id]);
  }

  getStatusColor(status: string): string {
    const colors: { [key: string]: string } = {
      'confirmed': 'primary',
      'processing': 'warning',
      'collected': 'secondary',
      'delivered': 'success',
      'refunded': 'medium'
    };
    return colors[status] || 'medium';
  }

  formatCurrency(amount: number | string): string {
    const numAmount = typeof amount === 'string' ? Number(amount) : amount;
    return `LSL ${numAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  toNumber(value: any): number {
    return Number(value || 0);
  }

  formatDate(date: string | Date): string {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async refresh(event?: any) {
    await this.loadOrders();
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

