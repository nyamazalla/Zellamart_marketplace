import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { CartService } from '../../services/cart.service';
import { CartItem } from '../../models/user.model';

@Component({
  selector: 'app-cartlist',
  templateUrl: './cartlist.page.html',
  styleUrls: ['./cartlist.page.scss'],
  standalone: false,
})
export class CartlistPage implements OnInit, OnDestroy {
  cartItems: CartItem[] = [];
  cartTotal = 0;
  private subscriptions: Subscription[] = [];

  constructor(
    private cartService: CartService,
    private router: Router
  ) { }

  ngOnInit() {
    this.loadCartItems();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  loadCartItems() {
    this.subscriptions.push(
      this.cartService.getCartItems().subscribe(items => {
        this.cartItems = items;
      })
    );

    this.subscriptions.push(
      this.cartService.getCartTotal().subscribe(total => {
        this.cartTotal = total;
      })
    );
  }

  getSubtotal() {
    return this.cartTotal;
  }

  removeItem(itemId: string) {
    this.cartService.removeFromCart(itemId).subscribe();
  }

  increaseQuantity(itemId: string, currentQuantity: number) {
    if (currentQuantity < 10) {
      this.cartService.updateQuantity(itemId, currentQuantity + 1).subscribe();
    }
  }

  decreaseQuantity(itemId: string, currentQuantity: number) {
    if (currentQuantity > 1) {
      this.cartService.updateQuantity(itemId, currentQuantity - 1).subscribe();
    } else {
      this.removeItem(itemId);
    }
  }

  goToCheckout() {
    this.router.navigate(['/checkout']);
  }

  continueShopping() {
    this.router.navigate(['/all-products']);
  }

  clearCart() {
    this.cartService.clearCart().subscribe();
  }

  // cartItems = [
  //   { name: 'Samsung Galaxy A12', price: 2500, image: 'https://picsum.photos/200?random=1' },
  //   { name: 'HP Laptop 14"', price: 7500, image: 'https://picsum.photos/200?random=2' },
  //   { name: 'Nike Shoes Shox', price: 1600, image: 'https://picsum.photos/200?random=3' },
  //   { name: 'Mohair', price: 500, image: 'https://picsum.photos/200?random=2' },
  //   { name: 'Mattrass', price: 700, image: 'https://picsum.photos/200?random=2' },
  //   { name: 'Bluetooth Headphones', price: 600, image: 'https://picsum.photos/200?random=3' }
  // ];

  // quantityMap: { [key: number]: number } = {}; // key: index, value: quantity

  // constructor() {
  //   // Initialize quantities to 1 for each item
  //   this.cartItems.forEach((_, index) => {
  //     this.quantityMap[index] = 1;
  //   });
  // }

  // getSubtotal() {
  //   return this.cartItems.reduce((acc, item, idx) => acc + (item.price * (this.quantityMap[idx] || 1)), 0);
  // }

  // removeItem(index: number) {
  //   this.cartItems.splice(index, 1);
  //   // Remove quantity entry as well and shift quantities for next items
  //   delete this.quantityMap[index];
  //   // Shift quantities keys for subsequent items
  //   const updatedQuantityMap: { [key: number]: number } = {};
  //   this.cartItems.forEach((_, i) => {
  //     updatedQuantityMap[i] = this.quantityMap[i] ?? 1;
  //   });
  //   this.quantityMap = updatedQuantityMap;
  // }

  // increaseQuantity(index: number) {
  //   if ((this.quantityMap[index] || 1) < 10) {
  //     this.quantityMap[index] = (this.quantityMap[index] || 1) + 1;
  //   }
  // }

  // decreaseQuantity(index: number) {
  //   if ((this.quantityMap[index] || 1) > 1) {
  //     this.quantityMap[index] = (this.quantityMap[index] || 1) - 1;
  //   } else {
  //     this.removeItem(index);
  //   }
  // }

  // ngOnInit() { }

  // cartItems = [
  //   { name: 'Samsung Galaxy A12', price: 2500, quantity: 1, image: 'https://picsum.photos/200?random=1' },
  //   { name: 'HP Laptop 14"', price: 7500, quantity: 1, image: 'https://picsum.photos/200?random=2' },
  //   { name: 'Nike Shoes Shox', price: 1600, quantity: 1, image: 'https://picsum.photos/200?random=3' },
  //   { name: 'Mohair', price: 500, quantity: 1, image: 'https://picsum.photos/200?random=2' },
  //   { name: 'Mattrass', price: 700, quantity: 1, image: 'https://picsum.photos/200?random=2' },
  //   { name: 'Bluetooth Headphones', price: 600, quantity: 2, image: 'https://picsum.photos/200?random=3' }
  // ];

  // getSubtotal() {
  //   return this.cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  // }

  // removeItem(index: number) {
  //   this.cartItems.splice(index, 1);
  // }

  // increaseQuantity(index: number) {
  //   if (this.cartItems[index].quantity < 10) {
  //     this.cartItems[index].quantity++;
  //   }
  // }

  // decreaseQuantity(index: number) {
  //   if (this.cartItems[index].quantity > 1) {
  //     this.cartItems[index].quantity--;
  //   } else {
  //     // quantity is 1, so remove item on decrease
  //     this.removeItem(index);
  //   }
  // }


  // constructor() { }

  // ngOnInit() {
  // }

}

