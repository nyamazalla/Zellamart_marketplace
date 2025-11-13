import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { OrderService } from '../../services/order.service';
import { Order } from '../../models/order.model';

@Component({
  selector: 'app-success',
  templateUrl: './success.page.html',
  styleUrls: ['./success.page.scss'],
  standalone: false,
})
export class SuccessPage implements OnInit, OnDestroy {
  order: Order | null = null;
  orderNumber: string = '';
  total: number = 0;
  deliveryMethod: string = 'Standard Delivery';
  deliveryDate: string = '';
  estimatedDelivery: string = '';
  isLoading = true;
  hasDelivery: boolean = false;
  private subscriptions: Subscription[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private orderService: OrderService
  ) { }

  ngOnInit() {
    this.loadOrderData();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  loadOrderData() {
    this.route.queryParams.subscribe(params => {
      const orderId = params['orderId'];
      const orderNumber = params['orderNumber'];
      const orderTotal = params['orderTotal'];
      const paymentMethod = params['paymentMethod'];
      const mobileNumber = params['mobileNumber'];
      
      if (orderId) {
        this.orderService.getOrderById(orderId).then(order => {
          if (order) {
            // Map snake_case fields from Supabase to camelCase
            const rawOrder = order as any;
            this.order = {
              ...order,
              orderNumber: order.orderNumber || rawOrder.order_number || orderNumber || '',
              paymentMethod: order.paymentMethod || rawOrder.payment_method || paymentMethod || 'N/A',
              paymentStatus: order.paymentStatus || rawOrder.payment_status || 'pending',
              createdAt: order.createdAt || rawOrder.created_at ? 
                (order.createdAt instanceof Date ? order.createdAt : 
                 rawOrder.created_at ? new Date(rawOrder.created_at) : 
                 new Date()) : new Date()
            };
            this.orderNumber = this.order.orderNumber;
            this.total = order.total || rawOrder.total || 0;
            this.hasDelivery = !!(order.shippingAddress || rawOrder.shipping_address) && 
                              ((order.shippingCost || rawOrder.shipping_cost || 0) > 0);
            this.calculateDeliveryInfo();
            this.isLoading = false;
          } else {
            this.router.navigate(['/dashboard']);
          }
        });
      } else if (orderNumber) {
        // Fallback if only order number is provided
        this.orderNumber = orderNumber;
        this.total = parseFloat(orderTotal) || 0;
        this.hasDelivery = false; // Can't determine from query params alone
        this.calculateDeliveryInfo();
        this.isLoading = false;
      } else {
        this.router.navigate(['/dashboard']);
      }
    });
  }

  calculateDeliveryInfo() {
    const now = new Date();
    const deliveryDate = new Date(now.getTime() + (3 * 24 * 60 * 60 * 1000)); // 3 days from now
    this.deliveryDate = deliveryDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
    
    const estimatedDelivery = new Date(now.getTime() + (5 * 24 * 60 * 60 * 1000)); // 5 days from now
    this.estimatedDelivery = estimatedDelivery.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  goToOrders() {
    this.router.navigate(['/orders-for-buyer']);
  }

  goToProducts() {
    this.router.navigate(['/all-products']);
  }

  goToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  downloadReceipt() {
    // In a real app, this would generate and download a PDF receipt
    console.log('Downloading receipt for order:', this.orderNumber);
  }

  shareOrder() {
    if (navigator.share) {
      navigator.share({
        title: 'Order Confirmation',
        text: `I just placed an order #${this.orderNumber} on ZellaMart!`,
        url: window.location.href
      });
    } else {
      navigator.clipboard.writeText(`Order #${this.orderNumber} - ₵${this.total}`);
    }
  }

  contactSupport() {
    // In a real app, this would open a support chat or contact form
    window.open('tel:+26656213973');
  }

  hasMoreItems(): boolean {
    return this.order?.items ? this.order.items.length > 3 : false;
  }

  getMoreItemsCount(): number {
    return this.order?.items ? this.order.items.length - 3 : 0;
  }

  // Convert Firebase Timestamp to Date for DatePipe
  getOrderDate(): Date | null {
    if (!this.order) return null;
    
    const rawOrder = this.order as any;
    const createdAt = this.order.createdAt || rawOrder.created_at;
    
    if (!createdAt) return null;
    
    // If it's a Firebase Timestamp, convert to Date
    if (createdAt && typeof createdAt === 'object' && 'toDate' in createdAt) {
      return (createdAt as any).toDate();
    }
    
    // If it's already a Date or timestamp, return as is
    return createdAt instanceof Date ? createdAt : new Date(createdAt);
  }
  
  getPaymentMethod(): string {
    if (!this.order) return 'N/A';
    const rawOrder = this.order as any;
    const method = this.order.paymentMethod || rawOrder.payment_method;
    if (!method) return 'N/A';
    
    // Format payment method for display
    if (method === 'mobile_money') return 'Mobile Money';
    return method.charAt(0).toUpperCase() + method.slice(1).replace('_', ' ');
  }
  
  getPaymentStatus(): string {
    if (!this.order) return 'N/A';
    const rawOrder = this.order as any;
    const status = this.order.paymentStatus || rawOrder.payment_status;
    if (!status) return 'N/A';
    
    // Format payment status for display
    return status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
  }
  
  isCashOnCollection(): boolean {
    if (!this.order) return false;
    const rawOrder = this.order as any;
    const method = this.order.paymentMethod || rawOrder.payment_method;
    return method === 'cash';
  }
}
