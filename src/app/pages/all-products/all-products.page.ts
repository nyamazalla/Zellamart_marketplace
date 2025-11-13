import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';
import { firstValueFrom } from 'rxjs';
import { ProductService } from '../../services/product.service';
import { SupabaseService } from '../../services/supabase.service';
import { CartService } from '../../services/cart.service';
import { IonicAuthenticationService } from '../../service/ionic-authentication.service';
import { Product, ProductFilter } from '../../models/product.model';
import { ToastController, AlertController } from '@ionic/angular';

@Component({
  selector: 'app-all-products',
  templateUrl: './all-products.page.html',
  styleUrls: ['./all-products.page.scss'],
  standalone: false,
})
export class AllProductsPage implements OnInit, OnDestroy {
  searchQuery = '';
  selectedCategory = 'all';
  priceRange: string | null = null;
  selectedBrand: string | null = null;
  isFilterOpen = false;
  favoriteProductIds: Set<string> = new Set();
  products: Product[] = [];
  filteredProducts: Product[] = [];
  brands: string[] = [];
  isLoading = false;
  cartItems: any[] = [];
  user: any = null;
  private subscriptions: Subscription[] = [];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private productService: ProductService,
    private cartService: CartService,
    private supabaseService: SupabaseService,
    private authService: IonicAuthenticationService,
    private toastController: ToastController,
    private alertController: AlertController
  ) { }

  async ngOnInit() {
    await this.loadUserData();
    if (this.user?.uid) {
      await this.loadFavorites();
    }
    this.loadProducts();
    this.checkRouteParams();
    this.loadCartItems();
  }

  loadCartItems() {
    const cartSubscription = this.cartService.getCartItems().subscribe(items => {
      this.cartItems = items;
    });
    this.subscriptions.push(cartSubscription);
  }

  isProductInCart(productId: string): boolean {
    return this.cartItems.some(item => item.productId === productId);
  }

  getProductQuantityInCart(productId: string): number {
    const item = this.cartItems.find(item => item.productId === productId);
    return item ? item.quantity : 0;
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  checkRouteParams() {
    this.route.queryParams.subscribe(params => {
      if (params['category']) {
        this.selectedCategory = params['category'];
        this.filterProducts();
      }
      if (params['search']) {
        this.searchQuery = params['search'];
        this.filterProducts();
      }
    });
  }

  async loadProducts() {
    this.isLoading = true;
    await this.loadProductsFromSupabaseByCategory();
    this.isLoading = false;
  }

  private async loadProductsFromSupabaseByCategory() {
    try {
      const category = this.selectedCategory === 'all' ? undefined : this.selectedCategory;
      const raw = await this.supabaseService.getProductsWithVendors({ category });

      // Map to Product[] and include actual vendor name
      const mapped: Product[] = (raw || []).map((p: any) => {
        const vendor = p.vendor || {};
        return {
          id: String(p.id),
          name: p.name || '',
          description: p.description || '',
          price: Number(p.price) || 0,
          originalPrice: Number(p.originalprice) || 0,
          category: p.category || '',
          subcategory: p.subcategory || undefined,
          brand: p.brand || '',
          images: p.images || [],
          thumbnail: p.thumbnail || (p.images?.[0] || 'assets/images/placeholder-product.svg'),
          rating: Number(p.rating) || 0,
          reviewCount: Number(p.reviewcount) || 0,
          stock: Number(p.quantity) || 0,
          quantity: Number(p.quantity) || 0,
          sku: p.sku || undefined,
          condition: p.condition || 'new',
          quality: p.quality || 'new',
          colors: p.colors || [],
          sizes: p.sizes || [],
          sizeGuide: p.sizeguide || undefined,
          weight: p.weight || undefined,
          dimensions: p.dimensions || undefined,
          tags: p.tags || [],
          isActive: p.isactive ?? true,
          isFeatured: p.isfeatured ?? false,
          inStock: p.instock ?? true,
          vendorId: p.vendorid || vendor.id || '',
          vendorName: (vendor.firstname && vendor.lastname)
            ? `${vendor.firstname} ${vendor.lastname}`
            : (vendor.firstname || vendor.lastname || 'Unknown Vendor'),
          vendorEmail: vendor.email || '',
          vendorRating: 0,
          createdAt: new Date(p.createdat || p.created_at || Date.now()),
          updatedAt: new Date(p.updatedat || p.updated_at || Date.now()),
          specifications: p.specifications || undefined,
          customFields: p.customfields || undefined,
          deliveryOptions: p.deliveryOptions || undefined,
          shippingInfo: p.shippingInfo || undefined,
          discount: Number(p.discount) || 0,
          status: p.status || 'active'
        } as Product;
      });

      // Load ratings and review counts from Supabase reviews table
      if (mapped.length > 0) {
        // Ensure product IDs are strings for consistent matching
        const productIds = mapped.map(p => String(p.id));
        const ratingsMap = await this.supabaseService.getProductRatings(productIds);
        
        // Update products with actual ratings from reviews
        mapped.forEach(product => {
          const productIdStr = String(product.id);
          const ratingData = ratingsMap.get(productIdStr);
          if (ratingData) {
            product.rating = ratingData.rating;
            product.reviewCount = ratingData.reviewCount;
          }
        });
      }

      this.products = mapped;
      this.filteredProducts = [...mapped];
      this.extractBrands();
    } catch (err) {
      console.error('Failed to load products by category from Supabase:', err);
      this.products = [];
      this.filteredProducts = [];
    }
  }

  extractBrands() {
    this.brands = [...new Set(this.products.map(p => p.brand).filter(brand => brand))] as string[];
    this.brands.sort();
  }

  openFilters() {
    this.isFilterOpen = true;
  }

  async filterProducts() {
    // Always refetch from Supabase when category changes to ensure server-side category filtering
    await this.loadProductsFromSupabaseByCategory();

    // Then apply client-side refinements on the already category-filtered set
    let result = [...this.products];

    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      result = result.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q)
      );
    }

    if (this.selectedBrand) {
      result = result.filter(p => p.brand === this.selectedBrand);
    }

    if (this.priceRange) {
      const [minStr, maxStr] = this.priceRange.split('-');
      const min = parseInt(minStr);
      const max = parseInt(maxStr);
      result = result.filter(p => p.price >= min && p.price <= max);
    }

    this.filteredProducts = result;
  }

  applyFilters() {
    this.filterProducts();
    this.isFilterOpen = false;
  }

  clearPrice() {
    this.priceRange = null;
    this.applyFilters();
  }

  clearBrand() {
    this.selectedBrand = null;
    this.applyFilters();
  }

  clearAllFilters() {
    this.searchQuery = '';
    this.selectedCategory = 'all';
    this.priceRange = null;
    this.selectedBrand = null;
    this.applyFilters();
  }

  async toggleFavorite(product: Product) {
    if (!this.user?.uid) {
      const toast = await this.toastController.create({
        message: 'Please login to add favorites',
        duration: 3000,
        color: 'warning',
        position: 'top'
      });
      await toast.present();
      this.router.navigate(['/login']);
      return;
    }

    try {
      const productIdStr = String(product.id);
      const isNowFavorite = await this.supabaseService.toggleFavorite(this.user.uid, productIdStr);
      
      // Update local Set
      if (isNowFavorite) {
        this.favoriteProductIds.add(productIdStr);
        const toast = await this.toastController.create({
          message: 'Added to favorites!',
          duration: 2000,
          color: 'success',
          position: 'top',
          icon: 'heart'
        });
        await toast.present();
      } else {
        this.favoriteProductIds.delete(productIdStr);
        const toast = await this.toastController.create({
          message: 'Removed from favorites',
          duration: 2000,
          color: 'medium',
          position: 'top',
          icon: 'heart-outline'
        });
        await toast.present();
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      const toast = await this.toastController.create({
        message: 'Failed to update favorites',
        duration: 3000,
        color: 'danger',
        position: 'top'
      });
      await toast.present();
    }
  }
  
  isFavorite(product: Product): boolean {
    // Ensure product ID is string for consistent matching
    return this.favoriteProductIds.has(String(product.id));
  }

  async addToCart(product: Product) {
    // Check if product is already in cart
    if (this.isProductInCart(product.id)) {
      const currentQuantity = this.getProductQuantityInCart(product.id);
      const toast = await this.toastController.create({
        message: `${product.name} is already in your cart (Quantity: ${currentQuantity}).`,
        duration: 3000,
        color: 'warning',
        position: 'top',
        icon: 'cart-outline',
        buttons: [
          {
            text: 'View Cart',
            handler: () => {
              this.router.navigate(['/cartlist']);
            }
          },
          {
            text: 'OK',
            role: 'cancel'
          }
        ]
      });
      await toast.present();
      return; // Don't add to cart if already exists
    }

    // Check for vendor conflict before adding to cart
    const currentCart = await firstValueFrom(this.cartService.getCartItems().pipe(take(1)));
    if (currentCart && currentCart.length > 0) {
      const existingVendorId = currentCart[0].vendorId;
      const existingVendorName = currentCart[0].vendorName || 'another vendor';
      
      if (existingVendorId !== product.vendorId) {
        // Different vendor - show alert
        const alert = await this.alertController.create({
          header: 'Vendor Restriction',
          subHeader: 'One Vendor Per Transaction',
          message: `You can only make a transaction from one vendor at a time. Your cart currently contains products from ${existingVendorName}. To add this product from ${product.vendorName || 'this vendor'}, you'll need to clear your current cart first.`,
          cssClass: 'vendor-alert',
          buttons: [
            {
              text: 'Clear Cart & Add',
              handler: async () => {
                await firstValueFrom(this.cartService.clearCart());
                this.cartService.addToCart(product, 1).subscribe(async success => {
                  if (success) {
                    const toast = await this.toastController.create({
                      message: `${product.name} added to cart!`,
                      duration: 2000,
                      color: 'success',
                      position: 'top',
                      icon: 'checkmark-circle-outline'
                    });
                    await toast.present();
                  }
                });
              }
            },
            {
              text: 'View Cart',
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
    }

    // Product is not in cart and vendor matches, proceed with adding
    this.cartService.addToCart(product, 1).subscribe(async success => {
      if (success) {
        const toast = await this.toastController.create({
          message: `${product.name} added to cart!`,
          duration: 2000,
          color: 'success',
          position: 'top',
          icon: 'checkmark-circle-outline'
        });
        await toast.present();
      } else {
        // This shouldn't happen now, but handle it just in case
        const toast = await this.toastController.create({
          message: 'Failed to add product to cart',
          duration: 3000,
          color: 'danger',
          position: 'top',
          icon: 'close-circle-outline'
        });
        await toast.present();
      }
    });
  }

  goToDetails(productId: string) {
    this.router.navigate(['/product-details'], { queryParams: { id: productId } });
  }

  getDiscountPercentage(product: Product): number | null {
    if (product.originalPrice && product.originalPrice > product.price) {
      const discount = ((product.originalPrice - product.price) / product.originalPrice) * 100;
      return Math.round(discount);
    }
    return null;
  }

  hasDiscount(product: Product): boolean {
    return this.getDiscountPercentage(product) !== null;
  }

  openAIChatbot() {
    this.router.navigate(['/ai-chatbot']);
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

  async loadFavorites() {
    if (!this.user?.uid) return;
    
    try {
      const favoriteIds = await this.supabaseService.getFavoriteProductIds(this.user.uid);
      this.favoriteProductIds = new Set(favoriteIds);
    } catch (error) {
      console.error('Error loading favorites:', error);
    }
  }
}
