import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AlertController } from '@ionic/angular';
import { CartService } from '../../services/cart.service';
import { OrderService } from '../../services/order.service';
import { AuthService } from '../../services/auth.service';
import { SupabaseService } from '../../services/supabase.service';
import { CartItem } from '../../models/user.model';
import { PaymentMethod } from '../../models/order.model';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.page.html',
  styleUrls: ['./checkout.page.scss'],
  standalone: false,
})
export class CheckoutPage implements OnInit, OnDestroy {
  cartItems: CartItem[] = [];
  subtotal = 0;
  deliveryEnabled = false;
  supportsDelivery = true;
  deliveryFee = 50;
  deliveryLocation = '';
  total = 0;

  paymentMethod: PaymentMethod = 'mobile_money';
  mobileNumber = '';
  sellerPhone = '50000000';

  shippingAddress = {
    firstName: '',
    lastName: '',
    street: '',
    city: '',
    country: 'Lesotho',
    phone: '',
    coordinates: ''
  };

  private subscriptions: Subscription[] = [];

  constructor(
    private cartService: CartService,
    private orderService: OrderService,
    private authService: AuthService,
    private supabaseService: SupabaseService,
    private router: Router,
    private alertController: AlertController
  ) { }

  ngOnInit() {
    this.loadCartItems();
    this.loadUserData();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  loadCartItems() {
    this.subscriptions.push(
      this.cartService.getCartItems().subscribe(items => {
        this.cartItems = items;
        this.calculateTotals();
      })
    );
  }

  loadUserData() {
    this.subscriptions.push(
      this.authService.getCurrentUser().subscribe(user => {
        if (user) {
          this.shippingAddress.firstName = user.firstName || user.firstname || '';
          this.shippingAddress.lastName = user.lastName || user.lastname || '';
          this.shippingAddress.phone = user.phone || '';
          this.mobileNumber = user.phone || '';
          
          // Use default address if available
          if (user.addresses && user.addresses.length > 0) {
            const defaultAddress = user.addresses.find(addr => addr.isDefault);
            if (defaultAddress) {
              this.shippingAddress = {
                firstName: defaultAddress.firstName,
                lastName: defaultAddress.lastName,
                street: defaultAddress.street,
                city: defaultAddress.city,
                country: defaultAddress.country,
                phone: defaultAddress.phone,
                coordinates: ''
              };
            }
          }
        }
      })
    );
  }

  calculateTotals() {
    this.subtotal = this.cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    this.deliveryFee = this.deliveryEnabled && this.supportsDelivery ? 50 : 0;
    this.total = this.subtotal + this.deliveryFee;
  }

  updateDeliveryFee() {
    this.calculateTotals();
  }

  getTotal() {
    return this.total;
  }

  async placeOrder() {
    if (this.cartItems.length === 0) {
      alert('Your cart is empty!');
      return;
    }

    if (this.paymentMethod === 'mobile_money' && !this.mobileNumber) {
      alert('⚠️ Please enter mobile number for payment.');
      return;
    }

    // Only validate shipping address if delivery is enabled
    if (this.deliveryEnabled) {
      if (!this.shippingAddress.firstName || !this.shippingAddress.lastName ||
          !this.shippingAddress.street || !this.shippingAddress.city) {
        alert('⚠️ Please fill in all required shipping address fields.');
        return;
      }
    }

    try {
      // Show loading state
      console.log('Processing payment...');
      
      // Create order with enhanced payment data
      // Note: Order is created with payment_status = 'pending' by default
      const order = await this.orderService.createOrderFromCart(
        this.cartItems, 
        this.shippingAddress, 
        this.paymentMethod
      );

      if (order) {
        // For mobile money payments, show payment confirmation alert
        if (this.paymentMethod === 'mobile_money') {
          await this.showPaymentConfirmationAlert(order);
        } else {
          // For other payment methods (cash), update to paid immediately
          await this.orderService.updatePaymentStatus(order.id, 'paid');
          
          // Clear cart
          this.cartService.clearCart().subscribe();
          
          // Navigate to success page
          this.navigateToSuccess(order);
        }
      }
    } catch (error) {
      console.error('Error processing order:', error);
      alert('❌ Error processing your order. Please try again.');
    }
  }

  private async showPaymentConfirmationAlert(order: any) {
    try {
      // Get vendor information (use first vendor from cart items)
      const firstVendorId = this.cartItems[0]?.vendorId;
      const vendorName = this.cartItems[0]?.vendorName || 'Vendor';
      let vendorPhone = this.sellerPhone; // Default fallback

      // Try to fetch vendor phone from database
      if (firstVendorId) {
        try {
          const { data: vendor, error } = await this.supabaseService.supabaseClient
            .from('users')
            .select('phone')
            .eq('id', firstVendorId)
            .single();

          if (!error && vendor?.phone) {
            vendorPhone = vendor.phone;
          }
        } catch (err) {
          console.log('Could not fetch vendor phone, using default:', err);
        }
      }

      // Build items list message
      const itemCount = this.cartItems.reduce((sum, item) => sum + item.quantity, 0);
      const itemsList = this.cartItems.map(item => 
        `• ${item.productName} (Qty: ${item.quantity}) - LSL ${(item.price * item.quantity).toFixed(2)}`
      ).join('\n');

      // Create alert message
      const message = `Confirm payment for ${itemCount} item(s)\n\n` +
        `Items:\n${itemsList}\n\n` +
        `Total: LSL ${this.total.toFixed(2)}\n\n` +
        `Vendor: ${vendorName}\n` +
        `Vendor Number: ${vendorPhone}\n\n` +
        `Enter your 4-digit PIN to complete payment:`;

      // Create and present alert
      const alert = await this.alertController.create({
        header: 'Confirm Payment',
        message: message,
        inputs: [
          {
            name: 'pin',
            type: 'tel',
            placeholder: 'Enter 4-digit PIN',
            attributes: {
              maxlength: 4,
              pattern: '[0-9]*'
            }
          }
        ],
        buttons: [
          {
            text: 'Cancel',
            role: 'cancel',
            handler: () => {
              // Payment status remains 'pending'
              this.cartService.clearCart().subscribe();
              this.navigateToSuccess(order);
            }
          },
          {
            text: 'Confirm Payment',
            handler: (data) => {
              if (data.pin && data.pin.length === 4 && /^\d{4}$/.test(data.pin)) {
                // Update payment status to paid
                this.orderService.updatePaymentStatus(order.id, 'paid').then(() => {
                  this.cartService.clearCart().subscribe();
                  this.navigateToSuccess(order);
                });
                return true;
              } else {
                // Prevent submission if PIN is not valid
                return false;
              }
            }
          }
        ],
        cssClass: 'payment-confirmation-alert'
      });

      await alert.present();
    } catch (error) {
      console.error('Error showing payment confirmation:', error);
      // Still navigate to success page even if alert fails
      this.cartService.clearCart().subscribe();
      this.navigateToSuccess(order);
    }
  }

  private navigateToSuccess(order: any) {
    this.router.navigate(['/success'], { 
      queryParams: { 
        orderId: order.id, 
        orderNumber: order.orderNumber, 
        orderTotal: order.total,
        paymentMethod: this.paymentMethod,
        mobileNumber: this.mobileNumber
      }  
    });
  }

  private generatePaymentReference(): string {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000);
    return `PAY-${timestamp}-${random}`;
  }

  goBack() {
    this.router.navigate(['/cartlist']);
  }
}
