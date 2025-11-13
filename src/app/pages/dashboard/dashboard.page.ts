import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, firstValueFrom } from 'rxjs';
import { SupabaseService } from 'src/app/services/supabase.service';
import { ProductService } from '../../services/product.service';
import { CartService } from '../../services/cart.service';
// import { FirebaseService } from '../../services/firebase.service';
import { IonicAuthenticationService } from '../../service/ionic-authentication.service';
import { ProductCategory } from '../../models/enhanced-models';
import { Product } from '../../models/product.model';
import { CartItem } from '../../models/user.model';
import { ToastController, LoadingController, AlertController } from '@ionic/angular';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: false,
})
export class DashboardPage implements OnInit, OnDestroy {
  
  slideOpts = {
    initialSlide: 0,
    speed: 600,
    autoplay: {
      delay: 4000,
    },
    loop: true,
    spaceBetween: 10,
    centeredSlides: true,
    slidesPerView: 1.1,
  };

  recentProducts: Product[] = [];
  totalProducts: number = 0;
  totalVendors: number = 0;
  totalOrders: number = 0;
  cartItems: CartItem[] = [];
  categories = [
    { name: 'Fashion', icon: 'shirt-outline', color: 'primary', category: 'Fashion' as ProductCategory },
    { name: 'Food', icon: 'restaurant-outline', color: 'success', category: 'Food' as ProductCategory },
    { name: 'Vehicles', icon: 'car-outline', color: 'warning', category: 'Vehicles' as ProductCategory },
    { name: 'Electronics', icon: 'phone-portrait-outline', color: 'secondary', category: 'Electronics' as ProductCategory },
    { name: 'Home', icon: 'home-outline', color: 'tertiary', category: 'Home' as ProductCategory },
    { name: 'Toys', icon: 'game-controller-outline', color: 'danger', category: 'Toys' as ProductCategory },
    { name: 'Entertainment', icon: 'musical-notes-outline', color: 'medium', category: 'Entertainment' as ProductCategory },
    { name: 'Other', icon: 'ellipse-outline', color: 'dark', category: 'Other' as ProductCategory }
  ];

  adverts = [
    {
      title: 'New iPhone 15 Pro',
      description: 'Latest technology at amazing prices!',
      image: 'https://picsum.photos/400/200?random=1',
      link: '/all-products?category=Electronics'
    },
    {
      title: 'Smart TV Sale',
      description: 'Big screens at small prices - Limited time!',
      image: 'https://picsum.photos/400/200?random=2',
      link: '/all-products?category=Electronics'
    },
    {
      title: 'Summer Fashion',
      description: 'Trendy outfits now in stock',
      image: 'https://picsum.photos/400/200?random=3',
      link: '/all-products?category=Fashion'
    },
    {
      title: 'Fresh Food',
      description: 'Organic produce delivered to your door',
      image: 'https://picsum.photos/400/200?random=4',
      link: '/all-products?category=Food'
    },
    {
      title: 'Home Decor',
      description: 'Transform your space with our collection',
      image: 'https://picsum.photos/400/200?random=5',
      link: '/all-products?category=Home'
    },
    {
      title: 'Vehicle Deals',
      description: 'Best prices on quality vehicles',
      image: 'https://picsum.photos/400/200?random=6',
      link: '/all-products?category=Vehicles'
    }
  ];

  selectedCategory = 'all';
  cartCount = 0;
  searchTerm = '';
  isLoading = false;
  user: any = null;
  private subscriptions: Subscription[] = [];
  favoriteProductIds: Set<string> = new Set();

  constructor(
    private router: Router,
    private supabaseService: SupabaseService,
    private cartService: CartService,
    // private firebaseService: FirebaseService,
    private authService: IonicAuthenticationService,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private alertController: AlertController
  ) { }

  async ngOnInit() {
    await this.loadUserData();
    if (this.user?.uid) {
      await this.loadFavorites();
    }
    this.loadRecentProducts();
    this.loadCartCount();
    this.loadCartItems();
    this.loadStatistics();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  async loadUserData() {
    try {
      // First, check localStorage for user data from login (contains correct Supabase UUID)
      const storedUser = localStorage.getItem('zellamart_user');
      if (storedUser) {
        try {
          const userData = JSON.parse(storedUser);
          if (userData.uid) {
            // Validate it's a UUID format
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (uuidRegex.test(userData.uid)) {
              // This is the correct Supabase UUID from login
              this.user = {
                uid: userData.uid,
                email: userData.email,
                firstname: userData.firstname,
                firstName: userData.firstname || userData.firstName || 'User',
                lastName: userData.lastname || userData.lastName || 'Name'
              };
              return; // Successfully loaded from localStorage
            }
          }
        } catch (error) {
          console.error('Error parsing stored user data:', error);
          // Fall through to try other methods
        }
      }

      // Fallback: Try to get user from auth service
      const currentUser = await this.authService.getCurrentUser();
      if (currentUser) {
        // Check if this is a Firebase user (has uid that's not a UUID)
        const firebaseUidPattern = /^[A-Za-z0-9]{28}$/;
        const isFirebaseUid = currentUser.uid && firebaseUidPattern.test(currentUser.uid);
        
        if (isFirebaseUid && currentUser.email) {
          // Firebase user - get Supabase UUID from users table by email
          try {
            const { data: userData, error } = await this.supabaseService.getUserByEmail(currentUser.email);
            if (!error && userData) {
              this.user = { 
                uid: userData.id, // Use Supabase UUID
                firebaseUid: currentUser.uid, // Keep Firebase UID for reference
                email: userData.email || currentUser.email,
                firstName: userData.firstname || userData.firstName,
                lastName: userData.lastname || userData.lastName
              };
            } else {
              // Fallback - use Firebase UID (will cause errors with favorites)
              console.warn('Could not find Supabase user for Firebase UID, favorites may not work');
              this.user = { uid: currentUser.uid, firstName: 'User', lastName: 'Name', email: currentUser.email };
            }
          } catch (error) {
            console.error('Error fetching Supabase user:', error);
            this.user = { uid: currentUser.uid, firstName: 'User', lastName: 'Name', email: currentUser.email };
          }
        } else {
          // Try Supabase auth directly (might already be a UUID)
          try {
            const supabaseUser = await this.supabaseService.getCurrentUser();
            if (supabaseUser && supabaseUser.id) {
              this.user = { 
                uid: supabaseUser.id, // Supabase UUID
                email: supabaseUser.email,
                firstName: 'User', 
                lastName: 'Name' 
              };
            } else {
              // Fallback to Firebase user
              this.user = { uid: currentUser.uid, firstName: 'User', lastName: 'Name', email: currentUser.email };
            }
          } catch (error) {
            console.error('Error getting Supabase user:', error);
            this.user = { uid: currentUser.uid, firstName: 'User', lastName: 'Name', email: currentUser.email };
          }
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  }

  async loadRecentProducts() {
    try {
      this.isLoading = true;
      const products = await this.supabaseService.getProducts();
      // Get recent products (last 2 products) - show maximum 2 for dashboard
      const recent = products.slice(-2).reverse();
      
      // Load ratings and review counts from Supabase
      if (recent.length > 0) {
        // Ensure product IDs are strings for consistent matching
        const productIds = recent.map(p => String(p.id));
        const ratingsMap = await this.supabaseService.getProductRatings(productIds);
        
        // Attach ratings and review counts to products
        this.recentProducts = recent.map(product => ({
          ...product,
          id: String(product.id), // Ensure ID is string for favorite matching
          rating: ratingsMap.get(String(product.id))?.rating || 0,
          reviewCount: ratingsMap.get(String(product.id))?.reviewCount || 0
        }));
      } else {
        this.recentProducts = recent;
      }
    } catch (error) {
      console.error('Error loading recent products:', error);
      await this.presentToast('Failed to load products', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  loadCartItems() {
    this.subscriptions.push(
      this.cartService.getCartItems().subscribe(items => {
        this.cartItems = items;
      })
    );
  }

  isProductInCart(productId: string): boolean {
    return this.cartItems.some(item => item.productId === productId);
  }

  getProductQuantityInCart(productId: string): number {
    const item = this.cartItems.find(item => item.productId === productId);
    return item ? item.quantity : 0;
  }

  async loadFavorites() {
    if (!this.user?.uid) return;
    
    try {
      const favoriteIds = await this.supabaseService.getFavoriteProductIds(this.user.uid);
      this.favoriteProductIds = new Set(favoriteIds);
    } catch (error) {
      console.error('Error loading favorites:', error);
    }
  }

  isFavorite(productId: string | number): boolean {
    // Ensure product ID is string for consistent matching
    return this.favoriteProductIds.has(String(productId));
  }

  async loadStatistics() {
    try {
      const products = await this.supabaseService.getProducts();
      this.totalProducts = products.length;
      
      // Get unique vendors
      const vendors = [...new Set(products.map(p => p.vendorId))];
      this.totalVendors = vendors.length;
      
      // For now, set a mock order count - in real app, get from orders collection
      this.totalOrders = Math.floor(Math.random() * 1000) + 500;
    } catch (error) {
      console.error('Error loading statistics:', error);
    }
  }

  loadCartCount() {
    this.subscriptions.push(
      this.cartService.getCartCount().subscribe(count => {
        this.cartCount = count;
      })
    );
  }

  async searchProducts() {
    if (!this.searchTerm.trim()) {
      await this.presentToast('Please enter a search term', 'warning');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Searching products...',
      spinner: 'crescent'
    });

    try {
      await loading.present();
      
      const searchResults = await this.supabaseService.getProducts().then(products => 
        products.filter(p => 
          p.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
          p.description.toLowerCase().includes(this.searchTerm.toLowerCase())
        )
      );
      
      await loading.dismiss();
      
      if (searchResults.length === 0) {
        await this.presentToast('No products found for your search', 'warning');
      } else {
        // Navigate to all products page with search results
        this.router.navigate(['/all-products'], { 
          queryParams: { 
            search: this.searchTerm,
            results: searchResults.length
          } 
        });
      }
    } catch (error) {
      await loading.dismiss();
      console.error('Search error:', error);
      await this.presentToast('Search failed. Please try again.', 'danger');
    }
  }

  async searchByCategory(category: ProductCategory) {
    const loading = await this.loadingController.create({
      message: 'Loading products...',
      spinner: 'crescent'
    });

    try {
      await loading.present();
      
      const products = await this.supabaseService.getProducts().then(products => 
        products.filter(p => p.category === category)
      );
      
      await loading.dismiss();
      
      this.router.navigate(['/all-products'], { 
        queryParams: { 
          category: category,
          results: products.length
        } 
      });
    } catch (error) {
      await loading.dismiss();
      console.error('Category search error:', error);
      await this.presentToast('Failed to load products', 'danger');
    }
  }

  goToDetails(productId: string) {
    this.router.navigate(['/product-details'], { queryParams: { id: productId } });
  }

  goToCategory(category: ProductCategory) {
    this.searchByCategory(category);
  }

  async addToCart(product: Product) {
    if (!this.user) {
      await this.presentToast('Please login to add items to cart', 'warning');
      this.router.navigate(['/login']);
      return;
    }

    // Check if product is already in cart
    if (this.isProductInCart(product.id)) {
      const quantity = this.getProductQuantityInCart(product.id);
      await this.presentToast(`${product.name} is already in your cart (Quantity: ${quantity}).`, 'warning');
      return;
    }

    try {
      // Check for vendor conflict
      const currentVendor = this.cartService.getCurrentVendor();
      
      if (currentVendor && currentVendor.vendorId !== product.vendorId) {
        // Different vendor - show alert with options
        const alert = await this.alertController.create({
          header: 'Different Vendor Detected',
          message: `Your cart contains items from ${currentVendor.vendorName || 'another vendor'}. Adding this product from ${product.vendorName || 'a different vendor'} will require clearing your current cart or completing your current order first.`,
          buttons: [
            {
              text: 'Clear Cart & Add',
              handler: async () => {
                await firstValueFrom(this.cartService.clearCart());
                await this.addProductToCart(product);
              }
            },
            {
              text: 'Go to Cart',
              handler: () => {
                this.router.navigate(['/cartlist']);
              }
            },
            {
              text: 'Cancel',
              role: 'cancel'
            }
          ]
        });
        await alert.present();
        return;
      }

      // Same vendor or empty cart - add product
      await this.addProductToCart(product);
    } catch (error) {
      console.error('Error adding to cart:', error);
      await this.presentToast('Failed to add product to cart', 'danger');
    }
  }

  private async addProductToCart(product: Product) {
    try {
      const result = await firstValueFrom(this.cartService.addToCart(product, 1));
      if (result) {
        await this.presentToast('Product added to cart!', 'success');
      } else {
        await this.presentToast('Could not add product to cart', 'warning');
      }
    } catch (error) {
      console.error('Error in addProductToCart:', error);
      await this.presentToast('Failed to add product to cart', 'danger');
    }
  }

  async addToFavorites(product: Product) {
    if (!this.user?.uid) {
      await this.presentToast('Please login to add favorites', 'warning');
      this.router.navigate(['/login']);
      return;
    }

    try {
      const productIdStr = String(product.id);
      const isNowFavorite = await this.supabaseService.toggleFavorite(this.user.uid, productIdStr);
      
      // Update local Set
      if (isNowFavorite) {
        this.favoriteProductIds.add(productIdStr);
        await this.presentToast('Added to favorites!', 'success');
      } else {
        this.favoriteProductIds.delete(productIdStr);
        await this.presentToast('Removed from favorites', 'success');
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      await this.presentToast('Failed to update favorites', 'danger');
    }
  }

  goToCart() {
    this.router.navigate(['/cartlist']);
  }

  openAIChatbot() {
    this.router.navigate(['/ai-chatbot']);
  }

  goToAllProducts() {
    this.router.navigate(['/all-products']);
  }

  goToAdvert(link: string) {
    this.router.navigate([link]);
  }

  formatPrice(price: number): string {
    return `LSL ${price.toLocaleString()}`;
  }

  private async presentToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'top'
    });
    await toast.present();
  }

  async logout() {
    const loading = await this.loadingController.create({
      message: 'Logging out...',
      spinner: 'crescent'
    });
    await loading.present();
  
    try {
      // Supabase logout
      const success = await this.supabaseService.logoutUser(); // from your supabase.service.ts
      if (success) {
        // Clear local session
        localStorage.removeItem('zellamart_user');
        await this.presentToast('Logged out successfully', 'success');
        this.router.navigate(['/login']);
      } else {
        await this.presentToast('Logout failed. Please try again.', 'danger');
      }
    } catch (error) {
      console.error('Logout error:', error);
      await this.presentToast('An error occurred while logging out', 'danger');
    } finally {
      await loading.dismiss();
    }
  }
  
}
