import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { Order, OrderItem, OrderStatus, PaymentStatus, PaymentMethod } from '../models/order.model';
import { CartItem } from '../models/user.model';
import { SupabaseService } from './supabase.service';
import { ErrorHandlerService } from './error-handler.service';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private ordersSubject = new BehaviorSubject<Order[]>([]);
  public orders$ = this.ordersSubject.asObservable();

  private mockOrders: Order[] = [];

  constructor(
    private supabaseService: SupabaseService,
    private errorHandler: ErrorHandlerService
  ) {}

  // Load orders from Supabase
  async loadOrders(): Promise<void> {
    try {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        const orders = await this.supabaseService.getOrdersByUser(user.uid);
        this.mockOrders = orders;
        this.ordersSubject.next([...this.mockOrders]);
      }
    } catch (error) {
      this.errorHandler.handleError(error, 'Load Orders');
    }
  }

  // Load vendor orders from Supabase
  async loadVendorOrders(vendorId: string): Promise<void> {
    try {
      const orders = await this.supabaseService.getOrdersByVendor(vendorId);
      this.mockOrders = orders;
      this.ordersSubject.next([...this.mockOrders]);
    } catch (error) {
      this.errorHandler.handleError(error, 'Load Vendor Orders');
    }
  }

  // Mock data for fallback
  private mockOrdersData: Order[] = [
    {
      id: '1',
      orderNumber: 'ZM-2024-001',
      userId: 'user1',
      vendorId: 'vendor1',
      vendorName: 'TechStore Pro',
      items: [
        {
          productId: '1',
          productName: 'Samsung Galaxy A12',
          productImage: 'https://picsum.photos/200/200?random=1',
          price: 2500,
          quantity: 1,
          total: 2500,
          vendorId: 'vendor1',
          vendorName: 'TechStore Pro'
        }
      ],
      subtotal: 2500,
      shippingCost: 0,
      discount: 0,
      total: 2500,
      status: 'delivered',
      paymentStatus: 'paid',
      paymentMethod: 'mobile_money',
      shippingAddress: {
        type: 'shipping',
        firstName: 'John',
        lastName: 'Doe',
        street: '123 Main Street',
        city: 'Accra',
        state: 'Greater Accra',
        zipCode: 'GA-001',
        country: 'Ghana',
        phone: '+233123456789',
        isDefault: true
      },
      notes: 'Please deliver during business hours',
      trackingNumber: 'TRK123456789',
      estimatedDelivery: new Date('2024-01-25'),
      actualDelivery: new Date('2024-01-24'),
      createdAt: new Date('2024-01-20'),
      updatedAt: new Date('2024-01-24')
    },
    {
      id: '2',
      orderNumber: 'ZM-2024-002',
      userId: 'user1',
      vendorId: 'vendor2',
      vendorName: 'Sports Central',
      items: [
        {
          productId: '2',
          productName: 'Nike Air Max 270',
          productImage: 'https://picsum.photos/200/200?random=2',
          price: 1200,
          quantity: 2,
          total: 2400,
          vendorId: 'vendor2',
          vendorName: 'Sports Central'
        }
      ],
      subtotal: 2400,
      shippingCost: 50,
      discount: 0,
      total: 2450,
      status: 'processing',
      paymentStatus: 'paid',
      paymentMethod: 'cash',
      shippingAddress: {
        type: 'shipping',
        firstName: 'John',
        lastName: 'Doe',
        street: '123 Main Street',
        city: 'Accra',
        state: 'Greater Accra',
        zipCode: 'GA-001',
        country: 'Ghana',
        phone: '+233123456789',
        isDefault: true
      },
      createdAt: new Date('2024-01-22'),
      updatedAt: new Date('2024-01-22')
    }
  ];

  getOrders(): Observable<Order[]> {
    return this.orders$;
  }

  async getOrderById(id: string): Promise<Order | null> {
    try {
      return await this.supabaseService.getOrderById(id);
    } catch (error) {
      console.error('Error getting order:', error);
      return null;
    }
  }

  async getOrdersByUser(userId: string): Promise<Order[]> {
    try {
      return await this.supabaseService.getOrdersByUser(userId);
    } catch (error) {
      console.error('Error getting user orders:', error);
      return [];
    }
  }

  async getOrdersByVendor(vendorId: string): Promise<Order[]> {
    try {
      return await this.supabaseService.getOrdersByVendor(vendorId);
    } catch (error) {
      console.error('Error getting vendor orders:', error);
      return [];
    }
  }

  async createOrderFromCart(cartItems: CartItem[], shipping_address: any, payment_method: PaymentMethod): Promise<Order | null> {
    try {
      // Group cart items by vendor
      const ordersByVendor = cartItems.reduce((groups, item) => {
        if (!groups[item.vendorId]) {
          groups[item.vendorId] = [];
        }
        groups[item.vendorId].push(item);
        return groups;
      }, {} as { [vendorId: string]: CartItem[] });

      // Create separate orders for each vendor
      const orders: Order[] = [];
      
      for (const vendor_id of Object.keys(ordersByVendor)) {
        const vendorItems = ordersByVendor[vendor_id];
        const vendorName = vendorItems[0].vendorName;
        
        const orderItems: OrderItem[] = vendorItems.map(item => ({
          productId: item.productId,
          productName: item.productName,
          productImage: item.productImage,
          price: item.price,
          quantity: item.quantity,
          total: item.price * item.quantity,
          vendorId: item.vendorId,
          vendorName: item.vendorName
        }));

        const subtotal = orderItems.reduce((sum, item) => sum + item.total, 0);
        const shipping_cost = subtotal > 1000 ? 0 : 50; // Free shipping over 1000
        const total = subtotal + shipping_cost;

        const user = await this.supabaseService.getCurrentUser();
const userId = user?.id;

if (!userId) {
  console.error('User ID is missing. Make sure the user is logged in.');
  // return;
}


                  // Get user ID from localStorage
      const storedUser = localStorage.getItem('zellamart_user');
      if (!storedUser) {
        throw new Error('User not logged in');
      }

      const parsedUser = JSON.parse(storedUser);
      // Try both uid and id fields, and validate it's a UUID format
      // const extractedUserId = parsedUser.uid || parsedUser.id;

      const extractedUserId =
  parsedUser?.uid && this.isValidUUID(parsedUser.uid)
    ? parsedUser.uid
    : parsedUser?.id && this.isValidUUID(parsedUser.id)
    ? parsedUser.id
    : null;

if (!extractedUserId) {
  console.error('Invalid user UUID detected:', parsedUser);
  throw new Error('Invalid user ID – cannot create order');
}

      console.log('Parsed user data:', parsedUser);
      console.log('Extracted user ID:', extractedUserId);
      console.log('Authenticated(supabase) user ID:', userId);


        const orderData = {
          // user_id: this.getCurrentUserId(),
          // user_id: extractedUserId,
          // user_id: 'aa036cba-5369-4bb3-9d3e-75ac24def60c',
          user_id: userId,
          vendor_id,
          // vendorName,
          items: orderItems,
          // subtotal,
          shipping_cost,
          discount: 0,
          total,
          payment_method,
          shipping_address,
          order_number: this.generateOrderNumber(),
          status: 'pending',
          payment_status: 'pending'
        };

        const order = await this.supabaseService.createOrder(orderData);
        
        if (order) {
          orders.push(order);
        }
      }

      // Refresh orders list
      await this.loadOrders();

      return orders[0] || null; // Return first order
    } catch (error) {
      console.error('Error creating order:', error);
      return null;
    }
  }

  private isValidUUID(uuid: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid);
  }

  private getCurrentUserId(): string {
    const userData = localStorage.getItem('zellamart_user');
    if (userData) {
      const user = JSON.parse(userData);
      return user.uid;
    }
    return 'anonymous';
  }

  async updateOrderStatus(orderId: string, status: OrderStatus, notes?: string): Promise<boolean> {
    try {
      await this.supabaseService.updateOrderStatus(orderId, status, notes);
      await this.loadOrders(); // Refresh orders
      return true;
    } catch (error) {
      console.error('Error updating order status:', error);
      return false;
    }
  }

  async updatePaymentStatus(orderId: string, paymentStatus: PaymentStatus): Promise<boolean> {
    try {
      await this.supabaseService.updatePaymentStatus(orderId, paymentStatus);
      await this.loadOrders(); // Refresh orders
      return true;
    } catch (error) {
      console.error('Error updating payment status:', error);
      return false;
    }
  }

  async cancelOrder(orderId: string, reason: string): Promise<boolean> {
    try {
      await this.supabaseService.cancelOrder(orderId, reason);
      await this.loadOrders(); // Refresh orders
      return true;
    } catch (error) {
      console.error('Error cancelling order:', error);
      return false;
    }
  }

  async addTrackingNumber(orderId: string, trackingNumber: string): Promise<boolean> {
    try {
      // Update order with tracking number and set status to shipped
      await this.supabaseService.addTrackingNumber(orderId, trackingNumber);
      await this.loadOrders(); // Refresh orders
      return true;
    } catch (error) {
      console.error('Error adding tracking number:', error);
      return false;
    }
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private generateOrderNumber(): string {
    const year = new Date().getFullYear();
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `ZM-${year}-${random}`;
  }
}
