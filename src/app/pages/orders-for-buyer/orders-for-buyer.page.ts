import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { SupabaseService } from '../../services/supabase.service';
import { Order, OrderStatus, Address } from '../../models/order.model';
import { ToastController, LoadingController } from '@ionic/angular';

@Component({
  selector: 'app-orders-for-buyer',
  templateUrl: './orders-for-buyer.page.html',
  styleUrls: ['./orders-for-buyer.page.scss'],
  standalone: false,
})
export class OrdersForBuyerPage implements OnInit, OnDestroy, AfterViewInit {
  orders: Order[] = [];
  filteredOrders: Order[] = [];
  selectedStatus: OrderStatus | 'all' = 'all';
  isLoading = true;
  userId: string | null = null;
  highlightedOrderId: string | null = null;
  private subscriptions: Subscription[] = [];
  @ViewChild('ordersContainer', { static: false }) ordersContainer!: ElementRef;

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
    private activatedRoute: ActivatedRoute,
    private toastController: ToastController,
    private loadingController: LoadingController
  ) { }

  ngOnInit() {
    this.loadOrders();
    this.setupOrderIdQueryParamHandler();
  }

  ngAfterViewInit() {
    // This will be handled after orders load
  }

  /**
   * Setup handler for orderId query parameter
   */
  private setupOrderIdQueryParamHandler() {
    this.activatedRoute.queryParams.subscribe(params => {
      if (params['orderId']) {
        const orderId = params['orderId'];
        this.highlightedOrderId = String(orderId);
        
        // Show a toast message if order was just updated
        this.presentToast(`Order #${orderId} status has been updated`, 'success', 3000);
        
        // Wait for orders to load, then scroll
        if (this.orders.length > 0) {
          setTimeout(() => {
            this.scrollToOrder(orderId);
            // Clear query param after scrolling
            this.clearOrderIdQueryParam();
          }, 500);
        }
      }
    });
  }

  /**
   * Clear orderId query parameter
   */
  private clearOrderIdQueryParam() {
    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: {},
      replaceUrl: true
    });
  }

  /**
   * Scroll to a specific order in the list
   */
  private scrollToOrder(orderId: string | number) {
    // Convert orderId to string for comparison
    const orderIdStr = String(orderId);
    
    // Try to find the order in the filtered orders
    const order = this.filteredOrders.find(o => String(o.id) === orderIdStr || String(o.orderNumber) === orderIdStr);
    
    if (order) {
      // Ensure the order is visible by setting status filter to 'all' if needed
      if (this.selectedStatus !== 'all' && order.status !== this.selectedStatus) {
        this.selectedStatus = 'all';
        this.filterOrders();
      }
      
      // Wait for DOM to update, then scroll
      setTimeout(() => {
        // Find the order element by ID
        const orderElement = document.getElementById(`order-${order.id}`);
        if (orderElement) {
          orderElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // Highlight the order briefly
          orderElement.classList.add('order-highlighted');
          // Expand the accordion if it's collapsed
          const accordion = orderElement.closest('ion-accordion');
          if (accordion) {
            (accordion as any).value = order.id;
          }
          setTimeout(() => {
            orderElement.classList.remove('order-highlighted');
            this.highlightedOrderId = null;
          }, 3000);
        }
      }, 300);
    }
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  async loadOrders() {
    this.isLoading = true;
    
    // Create and show loading indicator immediately
    const loading = await this.loadingController.create({
      message: 'Loading your orders...',
      spinner: 'crescent',
      duration: 0, // Keep showing until dismissed
      showBackdrop: true
    });
    await loading.present();

    console.log(" i'm here");

    try {
      // Get user ID from localStorage
      const storedUser = localStorage.getItem('zellamart_user');
      if (!storedUser) {
        throw new Error('User not logged in');
      }

      const parsedUser = JSON.parse(storedUser);
      // Try both uid and id fields, and validate it's a UUID format
      const extractedUserId = parsedUser.uid || parsedUser.id;
      
      console.log('Parsed user data:', parsedUser);
      console.log('Extracted user ID:', extractedUserId);

      // Validate user ID is a valid UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!extractedUserId || typeof extractedUserId !== 'string' || !uuidRegex.test(extractedUserId)) {
        console.error('Invalid user ID format:', extractedUserId);
        console.error('Full user object:', parsedUser);
        await loading.dismiss();
        await this.presentToast('Invalid user session. Please log in again.', 'danger');
        this.router.navigate(['/login']);
        return;
      }

      this.userId = extractedUserId;

      // Fetch orders from Supabase - get orders where current user is the buyer
      if (this.userId) {
        const rawOrders = await this.supabaseService.getOrdersByUser(this.userId);
        
        // Map Supabase orders to Order model based on actual database schema
        this.orders = rawOrders.map((order: any) => {
          // Parse shipping_address (may be JSONB or already an object)
          let shippingAddr = null;
          if (order.shipping_address) {
            if (typeof order.shipping_address === 'string') {
              try {
                shippingAddr = JSON.parse(order.shipping_address);
              } catch (e) {
                console.warn('Failed to parse shipping_address as JSON:', e);
                shippingAddr = {};
              }
            } else {
              shippingAddr = order.shipping_address;
            }
          }
          
          const vendor = order.vendor || {};
          
          // Get vendor name from users table - prefer displayname, then firstname + lastname
          let vendorName = '';
          if (vendor?.displayname) {
            vendorName = vendor.displayname;
          } else if (vendor?.firstname || vendor?.lastname) {
            vendorName = `${vendor.firstname || ''} ${vendor.lastname || ''}`.trim();
          } else {
            vendorName = 'Unknown Vendor';
          }
          
          // Parse items from jsonb field
          let parsedItems = [];
          if (order.items) {
            if (typeof order.items === 'string') {
              try {
                parsedItems = JSON.parse(order.items);
              } catch (e) {
                parsedItems = [];
              }
            } else if (Array.isArray(order.items)) {
              parsedItems = order.items;
            }
          }
          
          // Calculate subtotal from items if not in database
          const subtotal = parsedItems.reduce((sum: number, item: any) => {
            const price = parseFloat(item.price || item.unit_price || 0);
            const qty = parseInt(item.quantity || 0);
            return sum + (price * qty);
          }, 0);
          
          // Map shipping address to Address interface with all fields
          // Create a default address if shipping address is missing to satisfy type requirements
          let mappedShippingAddress: Address;
          if (shippingAddr && Object.keys(shippingAddr).length > 0) {
            mappedShippingAddress = {
              id: shippingAddr.id,
              type: 'shipping' as const,
              firstName: shippingAddr.firstName || shippingAddr.firstname || shippingAddr.first_name || '',
              lastName: shippingAddr.lastName || shippingAddr.lastname || shippingAddr.last_name || '',
              company: shippingAddr.company || '',
              street: shippingAddr.street || shippingAddr.street_address || '',
              apartment: shippingAddr.apartment || shippingAddr.apt || '',
              city: shippingAddr.city || '',
              state: shippingAddr.state || '',
              zipCode: shippingAddr.zipCode || shippingAddr.zip_code || shippingAddr.zip || '',
              country: shippingAddr.country || '',
              phone: shippingAddr.phone || shippingAddr.phoneNumber || '',
              isDefault: shippingAddr.isDefault || shippingAddr.is_default || false,
              coordinates: shippingAddr.coordinates || ''
            };
          } else {
            // Provide a default empty address to satisfy the type requirement
            mappedShippingAddress = {
              type: 'shipping' as const,
              firstName: '',
              lastName: '',
              street: '',
              city: '',
              state: '',
              zipCode: '',
              country: '',
              phone: '',
              isDefault: false
            };
          }
          
          // Use order_status as primary status field (per database schema)
          const orderStatus = order.status;
          // const orderStatus = order.order_status || order.status || 'pending';
          
          return {
            id: String(order.id), // Convert integer to string
            orderNumber: order.order_number || `ORD-${order.id}` || '',
            userId: order.user_id || '',
            vendorId: order.vendor_id || '',
            vendorName: vendorName,
            items: parsedItems.map((item: any) => ({
              productId: String(item.product_id || item.id || item.productId || ''),
              productName: item.product_name || item.name || item.title || item.productName || 'Unknown Product',
              productImage: item.product_image || item.image || item.image_url || item.productImage || '/assets/images/placeholder.png',
              price: parseFloat((item.price || item.unit_price || item.price || 0).toString()),
              quantity: parseInt((item.quantity || item.qty || 0).toString()),
              total: parseFloat((item.total || (item.price || item.unit_price || 0) * (item.quantity || item.qty || 0)).toString()),
              vendorId: order.vendor_id || item.vendor_id || '',
              vendorName: vendorName || item.vendor_name || ''
            })),
            subtotal: parseFloat((subtotal || 0).toString()),
            shippingCost: parseFloat((order.shipping_cost || 0).toString()),
            discount: parseFloat((order.discount || 0).toString()),
            total: parseFloat((order.total || 0).toString()),
            status: (orderStatus as OrderStatus),
            paymentStatus: (order.payment_status || 'pending') as any,
            paymentMethod: (order.payment_method || 'cash') as any,
            shippingAddress: mappedShippingAddress,
            billingAddress: undefined,
            notes: order.notes || '',
            trackingNumber: order.payment_reference || '',
            estimatedDelivery: undefined,
            actualDelivery: undefined,
            createdAt: order.created_at ? new Date(order.created_at) : new Date(),
            updatedAt: order.updated_at ? new Date(order.updated_at) : new Date(),
            cancelledAt: undefined,
            cancellationReason: ''
          };
        });
        this.orders = this.orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        this.filterOrders();
        
        // After orders are loaded, check if we need to scroll to a specific order
        const queryParams = this.activatedRoute.snapshot.queryParams;
        if (queryParams['orderId']) {
          setTimeout(() => {
            this.scrollToOrder(queryParams['orderId']);
            this.clearOrderIdQueryParam();
          }, 500);
        }
      } else {
        throw new Error('User ID not found');
      }
      
    } catch (error: any) {
      console.error('Error loading orders:', error);
      await this.presentToast(error.message || 'Failed to load orders', 'danger');
      this.orders = [];
      this.filteredOrders = [];
    } finally {
      await loading.dismiss();
      this.isLoading = false;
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

  // Buyer-specific status messages
  getBuyerStatusMessage(order: Order): string {
    switch (order.status) {
      case 'pending':
        return 'Your order is not confirmed yet. Please hang tight.';
      case 'processing':
        return 'Your order is being processed. Please hang tight.';
      case 'confirmed':
        // Order is confirmed but not collected yet - ready for collection
        return 'Your order is ready. Please collect it or contact the seller.';
      case 'collected':
        return 'You have collected your order.';
      case 'delivered':
        return 'Your order has been delivered successfully.';
      case 'cancelled':
        const reason = order.cancellationReason || order.notes || 'No reason provided';
        return `This order was cancelled. Reason: ${reason}`;
      default:
        return `Your order status is: ${this.getStatusLabel(order.status)}`;
    }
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

  contactVendor(order: Order) {
    // Navigate to messages with vendor
    this.router.navigate(['/messages'], { queryParams: { vendorId: order.vendorId } });
  }

  getOrderProgress(order: Order): number {
    const statusProgress = {
      'pending': 20,
      'confirmed': 40,
      'processing': 60,
      'collected': 80,
      'shipped': 80,
      'delivered': 100,
      'cancelled': 0,
      'refunded': 0
    };
    return statusProgress[order.status] || 0;
  }

  getStatusIcon(status: OrderStatus): string {
    const icons: { [key: string]: string } = {
      'pending': 'time-outline',
      'confirmed': 'checkmark-circle-outline',
      'processing': 'hourglass-outline',
      'collected': 'bag-check-outline',
      'delivered': 'checkmark-done-circle-outline',
      'cancelled': 'close-circle-outline'
    };
    return icons[status] || 'information-circle-outline';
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

  formatDate(date: Date | string): string {
    if (!date) return 'Unknown';
    
    const newDate = new Date(date);
    if (isNaN(newDate.getTime())) return 'Invalid Date';
  
    return newDate.toLocaleDateString();
  }

  trackByOrderId(index: number, order: Order): string {
    return order.id;
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning', duration: number = 2000) {
    const toast = await this.toastController.create({
      message,
      color,
      duration,
      position: 'top',
    });
    await toast.present();
  }
}

