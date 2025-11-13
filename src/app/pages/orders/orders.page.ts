import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { SupabaseService } from '../../services/supabase.service';
import { Order, OrderStatus } from '../../models/order.model';
import { ToastController, LoadingController, AlertController } from '@ionic/angular';

@Component({
  selector: 'app-orders',
  templateUrl: './orders.page.html',
  styleUrls: ['./orders.page.scss'],
  standalone: false,
})
export class OrdersPage implements OnInit, OnDestroy {
  orders: Order[] = [];
  filteredOrders: Order[] = [];
  selectedStatus: OrderStatus | 'all' = 'all';
  isLoading = true;
  userId: string | null = null;
  private subscriptions: Subscription[] = [];

  statusOptions = [
    { value: 'all', label: 'All Orders', color: 'medium' },
    { value: 'pending', label: 'Pending', color: 'warning' },
    { value: 'confirmed', label: 'Confirmed', color: 'primary' },
    { value: 'processing', label: 'Processing', color: 'secondary' },
    { value: 'collected', label: 'Collected', color: 'tertiary' },
    { value: 'delivered', label: 'Delivered', color: 'success' },
    { value: 'cancelled', label: 'Cancelled', color: 'danger' }
  ];

  constructor(
    private supabaseService: SupabaseService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private alertController: AlertController
  ) { }

  ngOnInit() {
    this.loadOrders();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  async loadOrders() {
    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Loading orders...',
      spinner: 'crescent',
    });
    await loading.present();

    try {
      // Get user ID from localStorage
      const storedUser = localStorage.getItem('zellamart_user');
      if (!storedUser) {
        throw new Error('User not logged in');
      }

      const parsedUser = JSON.parse(storedUser);
      this.userId = parsedUser.uid;
      console.log("My ID: ",  this.userId);

      // Fetch orders from Supabase - get orders where current user is the vendor
      if (this.userId) {
        const rawOrders = await this.supabaseService.getOrdersByVendor(this.userId);
        // Map Supabase orders to Order model
        this.orders = rawOrders.map((order: any) => {
          const customer = order.customer || {};
          const shippingAddr = order.shipping_address || order.shippingAddress || {};
          
          // Build customer name from customer data or shipping address
          let customerName = '';
          if (customer.firstname || customer.lastname) {
            customerName = `${customer.firstname || ''} ${customer.lastname || ''}`.trim();
          } else if (shippingAddr.firstName || shippingAddr.lastName) {
            customerName = `${shippingAddr.firstName || ''} ${shippingAddr.lastName || ''}`.trim();
          }

          return {
            id: order.id,
            orderNumber: order.order_number || order.orderNumber || '',
            userId: order.user_id || order.userId || '',
            vendorId: order.vendor_id || order.vendorId || '',
            vendorName: order.vendorName || customerName || 'Unknown Vendor',
            items: order.items || [],
            subtotal: order.subtotal || 0,
            shippingCost: order.shipping_cost || order.shippingCost || 0,
            discount: order.discount || 0,
            total: order.total || 0,
            status: (order.status || 'pending') as OrderStatus,
            paymentStatus: (order.payment_status || order.paymentStatus || 'pending') as any,
            paymentMethod: (order.payment_method || order.paymentMethod || 'cash') as any,
            shippingAddress: shippingAddr && Object.keys(shippingAddr).length > 0 ? {
              ...shippingAddr,
              firstName: shippingAddr.firstName || shippingAddr.firstname || customer.firstname || '',
              lastName: shippingAddr.lastName || shippingAddr.lastname || customer.lastname || '',
              phone: shippingAddr.phone || customer.phone || '',
              coordinates: shippingAddr.coordinates || ''
            } : undefined,
            billingAddress: order.billing_address || order.billingAddress,
            notes: order.notes || '',
            trackingNumber: order.tracking_number || order.trackingNumber || '',
            estimatedDelivery: order.estimated_delivery || order.estimatedDelivery ? new Date(order.estimated_delivery || order.estimatedDelivery) : undefined,
            actualDelivery: order.actual_delivery || order.actualDelivery ? new Date(order.actual_delivery || order.actualDelivery) : undefined,
            createdAt: order.created_at || order.createdAt ? new Date(order.created_at || order.createdAt) : new Date(),
            updatedAt: order.updated_at || order.updatedAt ? new Date(order.updated_at || order.updatedAt) : new Date(),
            cancelledAt: order.cancelled_at || order.cancelledAt ? new Date(order.cancelled_at || order.cancelledAt) : undefined,
            cancellationReason: order.cancellation_reason || order.cancellationReason || ''
          };
        });
        this.orders = this.orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        this.filterOrders();
      } else {
        throw new Error('User ID not found');
      }
      
    } catch (error: any) {
      console.error('Error loading orders:', error);
      await this.presentToast(error.message || 'Failed to load orders', 'danger');
    } finally {
      this.isLoading = false;
      await loading.dismiss();
    }
  }

  filterOrders() {
    if (this.selectedStatus === 'all') {
      this.filteredOrders = [...this.orders];
    } else {
      this.filteredOrders = this.orders.filter(order => order.status === this.selectedStatus);
    }
  }

  onStatusChange() {
    this.filterOrders();
  }

  getStatusColor(status: OrderStatus): string {
    const statusOption = this.statusOptions.find(option => option.value === status);
    return statusOption ? statusOption.color : 'medium';
  }

  getStatusLabel(status: OrderStatus): string {
    const statusOption = this.statusOptions.find(option => option.value === status);
    return statusOption ? statusOption.label : status;
  }

  getTotalItems(order: Order): number {
    return order.items.reduce((total, item) => total + item.quantity, 0);
  }

  goToOrderDetails(orderId: string) {
    this.router.navigate(['/order-details'], { queryParams: { id: orderId } });
  }

  trackOrder(order: Order) {
    if (order.trackingNumber) {
      // In a real app, this would open the tracking service
      window.open(`https://tracking.example.com/${order.trackingNumber}`, '_blank');
    }
  }

  reorder(order: Order) {
    // Add all items from this order to cart
    order.items.forEach(item => {
      // This would require a method to add items by product ID
      console.log('Adding to cart:', item);
    });
  }

  async cancelOrder(order: Order) {
    if (order.status !== 'pending' && order.status !== 'confirmed') {
      await this.presentToast('This order cannot be cancelled', 'warning');
      return;
    }

    const alert = await this.alertController.create({
      header: 'Cancel Order',
      message: 'Are you sure you want to cancel this order?',
      inputs: [
        {
          name: 'reason',
          type: 'textarea',
          placeholder: 'Reason for cancellation (optional)'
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
            const loading = await this.loadingController.create({
              message: 'Cancelling order...',
              spinner: 'crescent',
            });
            await loading.present();

            try {
              await this.supabaseService.cancelOrder(order.id, data.reason || 'Cancelled by user');
              await this.presentToast('Order cancelled successfully', 'success');
              await this.loadOrders();
            } catch (error: any) {
              console.error('Error cancelling order:', error);
              await this.presentToast(error.message || 'Failed to cancel order', 'danger');
            } finally {
              await loading.dismiss();
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async removeOrder(order: Order) {
    const alert = await this.alertController.create({
      header: 'Remove Order',
      message: 'Are you sure you want to permanently remove this order? This action cannot be undone.',
      buttons: [
        {
          text: 'Keep Order',
          role: 'cancel'
        },
        {
          text: 'Remove Order',
          role: 'destructive',
          handler: async () => {
            const loading = await this.loadingController.create({
              message: 'Removing order...',
              spinner: 'crescent',
            });
            await loading.present();

            try {
              const success = await this.supabaseService.deleteOrder(order.id);
              if (success) {
                await this.presentToast('Order removed successfully', 'success');
                await this.loadOrders();
              } else {
                await this.presentToast('Failed to remove order', 'danger');
              }
            } catch (error: any) {
              console.error('Error removing order:', error);
              await this.presentToast(error.message || 'Failed to remove order', 'danger');
            } finally {
              await loading.dismiss();
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async processOrder(order: Order) {
    const alert = await this.alertController.create({
      header: 'Update Order Status',
      message: 'Select the new status for this order:',
      inputs: [
        {
          type: 'radio',
          label: 'Confirmed',
          value: 'confirmed',
          checked: order.status === 'confirmed'
        },
        {
          type: 'radio',
          label: 'Processing',
          value: 'processing',
          checked: order.status === 'processing'
        },
        {
          type: 'radio',
          label: 'Collected',
          value: 'collected',
          checked: order.status === 'collected'
        },
        {
          type: 'radio',
          label: 'Delivered',
          value: 'delivered',
          checked: order.status === 'delivered'
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Update Status',
          handler: async (selectedStatus) => {
            if (!selectedStatus) {
              await this.presentToast('Please select a status', 'warning');
              return;
            }

            const loading = await this.loadingController.create({
              message: 'Updating order status...',
              spinner: 'crescent',
            });
            await loading.present();

            try {
              await this.supabaseService.updateOrderStatus(order.id, selectedStatus, `Order status updated to ${selectedStatus}`);
              await this.presentToast(`Order status updated to ${selectedStatus}`, 'success');
              await this.loadOrders();
            } catch (error: any) {
              console.error('Error updating order status:', error);
              await this.presentToast(error.message || 'Failed to update order status', 'danger');
            } finally {
              await loading.dismiss();
            }
          }
        }
      ]
    });
    await alert.present();
  }

  contactVendor(order: Order) {
    // Navigate to messages with customer (user who placed the order)
    this.router.navigate(['/messages'], { queryParams: { userId: order.userId } });
  }

  getCustomerName(order: Order): string {
    if (order.shippingAddress) {
      return `${order.shippingAddress.firstName || ''} ${order.shippingAddress.lastName || ''}`.trim() || 'Unknown Customer';
    }
    return 'Unknown Customer';
  }

  getPaymentMethodDisplay(order: Order): string {
    if (!order.paymentMethod) return 'N/A';
    if (order.paymentMethod === 'mobile_money') return 'Mobile Money';
    return order.paymentMethod.charAt(0).toUpperCase() + order.paymentMethod.slice(1).replace('_', ' ');
  }

  getPaymentStatusDisplay(order: Order): string {
    if (!order.paymentStatus) return 'N/A';
    return order.paymentStatus.charAt(0).toUpperCase() + order.paymentStatus.slice(1).replace('_', ' ');
  }

  getOrderProgress(order: Order): number {
    const statusProgress = {
      'pending': 20,
      'confirmed': 40,
      'processing': 60,
      'collected': 100,
      'shipped': 80,
      'delivered': 100,
      'cancelled': 0,
      'refunded': 0
    };
    return statusProgress[order.status] || 0;
  }

  formatDate2(date: Date | string): string {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  formatDate(date: any): string {
    if (!date) return 'Unknown'; // or return ''
    
    // If it's a string from Supabase (ISO format), convert to Date first
    const newDate = new Date(date);
    if (isNaN(newDate.getTime())) return 'Invalid Date';
  
    return newDate.toLocaleDateString(); // Format properly
  }
  

  async presentToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      color,
      duration: 3000,
      position: 'top',
    });
    await toast.present();
  }
}
