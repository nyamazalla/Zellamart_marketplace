import { Injectable, inject } from '@angular/core';
import { 
  Firestore, 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  limit,
  addDoc,
  serverTimestamp,
  Timestamp
} from '@angular/fire/firestore';
import { initializeApp } from 'firebase/app';
import { environment } from '../../environments/environment';
import { ErrorHandlerService } from './error-handler.service';

const app = initializeApp(environment.firebaseConfig);

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {
  private firestore: Firestore = inject(Firestore);

  constructor(private errorHandler: ErrorHandlerService) {}

  // User creating account
  async createUser(userData: any): Promise<void> {
    try {
      const userRef = doc(this.firestore, 'users', userData.uid);
      await setDoc(userRef, {
        ...userData,
        createdAt: new Date(),
        updatedAt: new Date()
      });
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Create User');
      throw error;
    }
  }

  async getUser(uid: string): Promise<any> {
    try {
      const userRef = doc(this.firestore, 'users', uid);
      const userSnap = await getDoc(userRef);
      return userSnap.exists() ? userSnap.data() : null;
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Get User');
      throw error;
    }
  }

  async updateUser(uid: string, userData: any): Promise<void> {
    const userRef = doc(this.firestore, 'users', uid);
    await updateDoc(userRef, {
      ...userData,
      updatedAt: serverTimestamp()
    });
  }

  async updateUserProfileImage(uid: string, profileImageUrl: string): Promise<void> {
    try {
      console.log('Updating profile image for user:', uid);
      
      const userDocRef = doc(this.firestore, 'users', uid);
      
      await updateDoc(userDocRef, {
        profileImageUrl: profileImageUrl,
        updatedAt: new Date()
      });
      
      console.log('Profile image updated successfully in Firestore');
    } catch (error) {
      console.error('Error updating profile image:', error);
      throw new Error(`Failed to update profile image: ${error}`);
    }
  }


  // Product Management
  async createProduct(productData: any): Promise<string> {
    const productRef = await addDoc(collection(this.firestore, 'products'), {
      ...productData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      inStock: true
    });
    return productRef.id;
  }

  async getProducts(): Promise<any[]> {
    const productsRef = collection(this.firestore, 'products');
    const q = query(productsRef, orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async getProductById(productId: string): Promise<any> {
    const productRef = doc(this.firestore, 'products', productId);
    const productSnap = await getDoc(productRef);
    return productSnap.exists() ? { id: productSnap.id, ...productSnap.data() } : null;
  }

  async updateProduct(productId: string, productData: any): Promise<void> {
    const productRef = doc(this.firestore, 'products', productId);
    await updateDoc(productRef, {
      ...productData,
      updatedAt: serverTimestamp()
    });
  }

  async deleteProduct(productId: string): Promise<void> {
    const productRef = doc(this.firestore, 'products', productId);
    await deleteDoc(productRef);
  }

  async searchProducts(searchTerm: string, category?: string, priceRange?: { min: number, max: number }): Promise<any[]> {
    let q = query(collection(this.firestore, 'products'));
    
    if (category) {
      q = query(q, where('category', '==', category));
    }
    
    const querySnapshot = await getDocs(q);
    let products = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    // Client-side filtering for text search and price range
    if (searchTerm) {
      products = products.filter((product: any) => 
        product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        product.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        product.vendorName?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    if (priceRange) {
      products = products.filter((product: any) => 
        product.price >= priceRange.min && product.price <= priceRange.max
      );
    }
    
    return products;
  }

  // Cart Management
  async addToCart(userId: string, cartItem: any): Promise<void> {
    const cartRef = doc(this.firestore, 'carts', userId);
    const cartSnap = await getDoc(cartRef);
    
    if (cartSnap.exists()) {
      const cartData = cartSnap.data() as any;
      const existingItemIndex = cartData['items'].findIndex((item: any) => item.productId === cartItem.productId);
      
      if (existingItemIndex >= 0) {
        cartData['items'][existingItemIndex].quantity += cartItem.quantity;
      } else {
        cartData['items'].push(cartItem);
      }
      
      await updateDoc(cartRef, {
        items: cartData['items'],
        updatedAt: serverTimestamp()
      });
    } else {
      await setDoc(cartRef, {
        userId,
        items: [cartItem],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  }

  async getCart(userId: string): Promise<any> {
    const cartRef = doc(this.firestore, 'carts', userId);
    const cartSnap = await getDoc(cartRef);
    return cartSnap.exists() ? cartSnap.data() : { items: [] };
  }

  async updateCartItem(userId: string, productId: string, quantity: number): Promise<void> {
    const cartRef = doc(this.firestore, 'carts', userId);
    const cartSnap = await getDoc(cartRef);
    
    if (cartSnap.exists()) {
      const cartData = cartSnap.data() as any;
      const itemIndex = cartData['items'].findIndex((item: any) => item.productId === productId);
      
      if (itemIndex >= 0) {
        if (quantity <= 0) {
          cartData['items'].splice(itemIndex, 1);
        } else {
          cartData['items'][itemIndex].quantity = quantity;
        }
        
        await updateDoc(cartRef, {
          items: cartData['items'],
          updatedAt: serverTimestamp()
        });
      }
    }
  }

  async clearCart(userId: string): Promise<void> {
    const cartRef = doc(this.firestore, 'carts', userId);
    await updateDoc(cartRef, {
      items: [],
      updatedAt: serverTimestamp()
    });
  }

  // Favorites Management
  async addToFavorites(userId: string, productId: string): Promise<void> {
    const favoriteRef = doc(this.firestore, 'favorites', `${userId}_${productId}`);
    await setDoc(favoriteRef, {
      userId,
      productId,
      createdAt: serverTimestamp()
    });
  }

  async removeFromFavorites(userId: string, productId: string): Promise<void> {
    const favoriteRef = doc(this.firestore, 'favorites', `${userId}_${productId}`);
    await deleteDoc(favoriteRef);
  }

  async getFavorites(userId: string): Promise<any[]> {
    const favoritesRef = collection(this.firestore, 'favorites');
    const q = query(favoritesRef, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => doc.data());
  }

  async isFavorite(userId: string, productId: string): Promise<boolean> {
    const favoriteRef = doc(this.firestore, 'favorites', `${userId}_${productId}`);
    const favoriteSnap = await getDoc(favoriteRef);
    return favoriteSnap.exists();
  }


  // Transaction Management
  async createTransaction(transactionData: any): Promise<string> {
    const transactionRef = await addDoc(collection(this.firestore, 'transactions'), {
      ...transactionData,
      createdAt: serverTimestamp()
    });
    return transactionRef.id;
  }

  async getTransactions(userId: string, userRole: string): Promise<any[]> {
    const transactionsRef = collection(this.firestore, 'transactions');
    let q;
    
    if (userRole === 'vendor') {
      q = query(transactionsRef, where('vendorId', '==', userId), orderBy('createdAt', 'desc'));
    } else {
      q = query(transactionsRef, where('userId', '==', userId), orderBy('createdAt', 'desc'));
    }
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  // Note: File upload functionality moved to SupabaseService
  // This service now focuses only on Firestore data operations

  // Order Management
  async createOrder(orderData: any): Promise<string> {
    try {
      // Generate order number
      const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
      
      const orderRef = await addDoc(collection(this.firestore, 'orders'), {
        ...orderData,
        orderNumber,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        status: 'pending',
        paymentStatus: 'pending',
        // Ensure all required fields are present
        items: orderData.items || [],
        subtotal: orderData.subtotal || 0,
        shippingCost: orderData.shippingCost || 0,
        tax: orderData.tax || 0,
        discount: orderData.discount || 0,
        total: orderData.total || 0,
        shippingAddress: orderData.shippingAddress || {},
        paymentMethod: orderData.paymentMethod || 'cash'
      });
      return orderRef.id;
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Create Order');
      throw error;
    }
  }

  async updateOrderStatus(orderId: string, status: string, paymentStatus?: string, notes?: string): Promise<void> {
    try {
      const orderRef = doc(this.firestore, 'orders', orderId);
      const updateData: any = {
        status,
        updatedAt: serverTimestamp()
      };
      
      if (paymentStatus) {
        updateData.paymentStatus = paymentStatus;
      }
      
      if (notes) {
        updateData.notes = notes;
      }
      
      // Add status-specific timestamps
      if (status === 'delivered') {
        updateData.actualDelivery = serverTimestamp();
      } else if (status === 'shipped') {
        updateData.shippedAt = serverTimestamp();
      } else if (status === 'cancelled') {
        updateData.cancelledAt = serverTimestamp();
      }
      
      await updateDoc(orderRef, updateData);
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Update Order Status');
      throw error;
    }
  }

  async getOrdersByVendor(vendorId: string): Promise<any[]> {
    try {
      const ordersRef = collection(this.firestore, 'orders');
      const q = query(
        ordersRef,
        where('vendorId', '==', vendorId),
        orderBy('createdAt', 'desc')
      );
      
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Get Orders by Vendor');
      throw error;
    }
  }

  async getOrdersByUser(userId: string): Promise<any[]> {
    try {
      const ordersRef = collection(this.firestore, 'orders');
      const q = query(
        ordersRef,
        where('userId', '==', userId),
        orderBy('createdAt', 'desc')
      );
      
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Get Orders by User');
      throw error;
    }
  }

  async getOrderById(orderId: string): Promise<any> {
    try {
      const orderRef = doc(this.firestore, 'orders', orderId);
      const orderSnap = await getDoc(orderRef);
      return orderSnap.exists() ? { id: orderSnap.id, ...orderSnap.data() } : null;
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Get Order by ID');
      throw error;
    }
  }

  // Sales Analytics
  async getSalesData(vendorId: string, period: string): Promise<any[]> {
    try {
      const ordersRef = collection(this.firestore, 'orders');
      const now = new Date();
      let startDate: Date;
      let endDate: Date = now;
      
      switch (period) {
        case 'today':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
          break;
        case 'yesterday':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
          endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'week':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'year':
          startDate = new Date(now.getFullYear(), 0, 1);
          break;
        default:
          startDate = new Date(0);
      }
      
      const q = query(
        ordersRef, 
        where('vendorId', '==', vendorId),
        where('createdAt', '>=', Timestamp.fromDate(startDate)),
        where('createdAt', '<=', Timestamp.fromDate(endDate)),
        orderBy('createdAt', 'desc')
      );
      
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Get Sales Data');
      throw error;
    }
  }

  // Get comprehensive sales analytics
  async getSalesAnalytics(vendorId: string, period: string): Promise<any> {
    try {
      const orders = await this.getSalesData(vendorId, period);
      
      const analytics = {
        totalOrders: orders.length,
        totalRevenue: 0,
        averageOrderValue: 0,
        completedOrders: 0,
        pendingOrders: 0,
        cancelledOrders: 0,
        totalItemsSold: 0,
        topProducts: [] as any[],
        salesByStatus: {} as { [key: string]: number },
        salesByDay: {} as { [key: string]: number },
        revenueByDay: {} as { [key: string]: number }
      };

      // Calculate basic metrics
      orders.forEach(order => {
        analytics.totalRevenue += order.total || 0;
        analytics.totalItemsSold += order.items?.reduce((sum: number, item: any) => sum + item.quantity, 0) || 0;
        
        // Count by status
        analytics.salesByStatus[order.status] = (analytics.salesByStatus[order.status] || 0) + 1;
        
        if (order.status === 'delivered') analytics.completedOrders++;
        else if (order.status === 'pending') analytics.pendingOrders++;
        else if (order.status === 'cancelled') analytics.cancelledOrders++;
        
        // Group by day
        const orderDate = new Date(order.createdAt?.toDate?.() || order.createdAt).toDateString();
        analytics.salesByDay[orderDate] = (analytics.salesByDay[orderDate] || 0) + 1;
        analytics.revenueByDay[orderDate] = (analytics.revenueByDay[orderDate] || 0) + (order.total || 0);
      });

      analytics.averageOrderValue = analytics.totalOrders > 0 ? analytics.totalRevenue / analytics.totalOrders : 0;

      // Calculate top products
      const productSales: { [key: string]: { name: string; sales: number; quantity: number } } = {};
      orders.forEach(order => {
        if (order.items) {
          order.items.forEach((item: any) => {
            if (productSales[item.productId]) {
              productSales[item.productId].sales += item.total || 0;
              productSales[item.productId].quantity += item.quantity || 0;
            } else {
              productSales[item.productId] = {
                name: item.productName || 'Unknown Product',
                sales: item.total || 0,
                quantity: item.quantity || 0
              };
            }
          });
        }
      });

      analytics.topProducts = Object.values(productSales)
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 10);

      return analytics;
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'Get Sales Analytics');
      throw error;
    }
  }

  // Vendor Management
  async getVendors(): Promise<any[]> {
    const vendorsRef = collection(this.firestore, 'users');
    const q = query(vendorsRef, where('role', '==', 'vendor'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async getVendorById(vendorId: string): Promise<any> {
    const vendorRef = doc(this.firestore, 'users', vendorId);
    const vendorSnap = await getDoc(vendorRef);
    return vendorSnap.exists() ? { id: vendorSnap.id, ...vendorSnap.data() } : null;
  }
}
