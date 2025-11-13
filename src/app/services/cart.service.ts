import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { CartItem } from '../models/user.model';
import { Product } from '../models/product.model';
import { ToastController } from '@ionic/angular';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private cartSubject = new BehaviorSubject<CartItem[]>([]);
  public cart$ = this.cartSubject.asObservable();

  private cartItems: CartItem[] = [];

  constructor(private toastController: ToastController) {
    this.loadCartFromStorage();
  }

  private loadCartFromStorage(): void {
    const savedCart = localStorage.getItem('zellamart_cart');
    if (savedCart) {
      try {
        this.cartItems = JSON.parse(savedCart);
        this.cartSubject.next([...this.cartItems]);
      } catch (error) {
        console.error('Error loading cart from storage:', error);
        this.cartItems = [];
      }
    }
  }

  private saveCartToStorage(): void {
    localStorage.setItem('zellamart_cart', JSON.stringify(this.cartItems));
  }

  getCartItems(): Observable<CartItem[]> {
    return this.cart$;
  }

  getCartCount(): Observable<number> {
    return new Observable(observer => {
      this.cart$.subscribe(items => {
        const count = items.reduce((total, item) => total + item.quantity, 0);
        observer.next(count);
      });
    });
  }

  getCartTotal(): Observable<number> {
    return new Observable(observer => {
      this.cart$.subscribe(items => {
        const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        observer.next(total);
      });
    });
  }

  addToCart(product: Product, quantity: number = 1): Observable<boolean> {
    // Check if product already exists in cart - don't increment quantity
    const existingItem = this.cartItems.find(item => item.productId === product.id);
    if (existingItem) {
      // Product already in cart - don't add again or increment
      return of(false);
    }

    // Check if cart already has items from a different vendor
    if (this.cartItems.length > 0) {
      const existingVendorId = this.cartItems[0].vendorId;
      if (existingVendorId !== product.vendorId) {
        // Different vendor - return false (caller should handle alert)
        return of(false);
      }
    }

    // Add new item to cart
    const newItem: CartItem = {
      id: this.generateId(),
      productId: product.id,
      productName: product.name,
      productImage: product.thumbnail,
      price: product.price,
      quantity,
      vendorId: product.vendorId,
      vendorName: product.vendorName,
      addedAt: new Date()
    };
    this.cartItems.push(newItem);

    this.cartSubject.next([...this.cartItems]);
    this.saveCartToStorage();
    return of(true);
  }

  // Method to show vendor restriction warning
  private async showVendorRestrictionWarning(newVendorName: string, existingVendorName: string): Promise<void> {
    const toast = await this.toastController.create({
      message: `Cannot add products from ${newVendorName}. Your cart already contains items from ${existingVendorName}. Please complete your current order or clear your cart to add items from a different vendor.`,
      duration: 10000,
      color: 'warning',
      position: 'top',
      buttons: [
        {
          text: 'Clear Cart',
          handler: () => {
            this.clearCart();
          }
        },
        {
          text: 'OK',
          role: 'cancel'
        }
      ]
    });
    await toast.present();
  }

  // Method to clear cart (useful when user wants to switch vendors)
  clearCart(): Observable<boolean> {
    this.cartItems = [];
    this.cartSubject.next([]);
    this.saveCartToStorage();
    return of(true);
  }

  // Method to get current vendor info
  getCurrentVendor(): { vendorId: string; vendorName: string } | null {
    if (this.cartItems.length === 0) return null;
    return {
      vendorId: this.cartItems[0].vendorId,
      vendorName: this.cartItems[0].vendorName
    };
  }

  updateQuantity(itemId: string, quantity: number): Observable<boolean> {
    const item = this.cartItems.find(item => item.id === itemId);
    if (!item) return of(false);

    if (quantity <= 0) {
      return this.removeFromCart(itemId);
    }

    item.quantity = quantity;
    this.cartSubject.next([...this.cartItems]);
    this.saveCartToStorage();
    return of(true);
  }

  removeFromCart(itemId: string): Observable<boolean> {
    const index = this.cartItems.findIndex(item => item.id === itemId);
    if (index === -1) return of(false);

    this.cartItems.splice(index, 1);
    this.cartSubject.next([...this.cartItems]);
    this.saveCartToStorage();
    return of(true);
  }

  getCartByVendor(): Observable<{ [vendorId: string]: CartItem[] }> {
    return new Observable(observer => {
      this.cart$.subscribe(items => {
        const groupedByVendor = items.reduce((groups, item) => {
          if (!groups[item.vendorId]) {
            groups[item.vendorId] = [];
          }
          groups[item.vendorId].push(item);
          return groups;
        }, {} as { [vendorId: string]: CartItem[] });
        observer.next(groupedByVendor);
      });
    });
  }

  getVendorTotal(vendorId: string): Observable<number> {
    return new Observable(observer => {
      this.cart$.subscribe(items => {
        const vendorItems = items.filter(item => item.vendorId === vendorId);
        const total = vendorItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        observer.next(total);
      });
    });
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}
