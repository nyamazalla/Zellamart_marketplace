import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { ToastController, AlertController, ActionSheetController, ModalController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';
import { firstValueFrom } from 'rxjs';
import { ProductService } from '../../services/product.service';
import { CartService } from '../../services/cart.service';
import { SupabaseService } from '../../services/supabase.service';
import { Product, ProductReview } from '../../models/product.model';
import { ProductReportModalComponent, ProductReportModalData, ProductReportResult } from '../../components/product-report-modal/product-report-modal.component';
import { User } from '../../models/user.model';

@Component({
  selector: 'app-product-details',
  templateUrl: './product-details.page.html',
  styleUrls: ['./product-details.page.scss'],
  standalone: false,
})
export class ProductDetailsPage implements OnInit, OnDestroy {
  user: User | null = null;
  product: Product | null = null;
  reviews: ProductReview[] = [];
  selectedImageIndex = 0;
  quantity = 1;
  isInCart = false;
  isFavorite = false;
  isLoading = true;
  relatedProducts: Product[] = [];
  selectedColor: string = '';
  selectedSize: string = '';
  private subscriptions: Subscription[] = [];
  currentUserId: string | null = null;
  currentUserRole: string | null = null;
  newRating: number = 0;
  newComment: string = '';
  submittingReview = false;
  avgRating: number = 0;
  totalReviews: number = 0;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private toastController: ToastController,
    private alertController: AlertController,
    private actionSheetController: ActionSheetController,
    private modalController: ModalController,
    private productService: ProductService,
    private cartService: CartService,
    private supabaseService: SupabaseService,
  ) { }

  ngOnInit() {
    this.loadCurrentUser();
    this.loadProduct();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  loadProduct() {
    this.route.queryParams.subscribe(params => {
      const productId = params['id'];
      if (productId) {
        this.isLoading = true;
        this.productService.getProductById(productId).then(product => {
          if (product) {
            this.product = product;
            // Ensure images array is properly initialized
            if (!this.product.images || this.product.images.length === 0) {
              this.product.images = [this.product.thumbnail];
            }
            this.selectedImageIndex = 0;
            this.loadReviews(productId);
            this.loadRelatedProducts();
            this.checkCartStatus();
            this.isLoading = false;
          } else {
            this.showErrorToast('Product not found');
            this.router.navigate(['/all-products']);
          }
        }).catch(error => {
          console.error('Error loading product:', error);
          this.showErrorToast('Failed to load product details');
          this.isLoading = false;
          this.router.navigate(['/all-products']);
        });
      } else {
        this.router.navigate(['/all-products']);
      }
    });
  }

  loadReviews(productId: string) {
    this.subscriptions.push(
      this.productService.getProductReviews(productId).subscribe(async (reviews) => {
        this.reviews = reviews;
        this.computeReviewStats();
        // Mark liked status for current user
        if (this.currentUserId) {
          await this.markUserLikes();
        }
      })
    );
  }

  private computeReviewStats() {
    const count = this.reviews.length;
    this.totalReviews = count;
    if (count === 0) {
      this.avgRating = 0;
      return;
    }
    const sum = this.reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    this.avgRating = Math.round((sum / count) * 10) / 10; // one decimal
  }

  private loadCurrentUser() {
    try {
      const savedUser = localStorage.getItem('zellamart_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        this.currentUserId = parsed.uid || parsed.id || null;
        this.currentUserRole = parsed.role || null;
      }
    } catch (_) {
      this.currentUserId = null;
      this.currentUserRole = null;
    }
  }

  private async markUserLikes() {
    if (!this.currentUserId) return;
    try {
      const checks = this.reviews.map(async (rev: any) => {
        const liked = await this.supabaseService.hasUserLikedReview(rev.id, this.currentUserId!);
        rev.isLiked = liked;
      });
      await Promise.all(checks);
    } catch (err) {
      // non-blocking
    }
  }

  async toggleLike(review: any) {
    if (!this.currentUserId) {
      await this.showToast('Please log in to like reviews.', 'warning');
      return;
    }
    try {
      if (review.isLiked) {
        const ok = await this.supabaseService.unlikeReview(review.id, this.currentUserId);
        if (ok) {
          review.isLiked = false;
          review.helpful = Math.max(0, (review.helpful || 0) - 1);
        }
      } else {
        const ok = await this.supabaseService.likeReview(review.id, this.currentUserId);
        if (ok) {
          review.isLiked = true;
          review.helpful = (review.helpful || 0) + 1;
        }
      }
    } catch (err) {
      await this.showToast('Unable to update like. Try again.', 'danger');
    }
  }

  loadRelatedProducts() {
    if (this.product) {
      this.productService.getProductsByCategory(this.product.category).then(products => {
        this.relatedProducts = products.filter(p => p.id !== this.product?.id).slice(0, 4);
      });
    }
  }

  checkCartStatus() {
    if (this.product) {
      this.subscriptions.push(
        this.cartService.getCartItems().subscribe(items => {
          this.isInCart = items.some(item => item.productId === this.product?.id);
        })
      );
    }
  }

  selectImage(index: number) {
    if (this.product && this.product.images && index < this.product.images.length) {
      this.selectedImageIndex = index;
    }
  }

  async showErrorToast(message: string) {
    const toast = await this.toastController.create({
      message: message,
      duration: 3000,
      position: 'bottom',
      color: 'danger'
    });
    await toast.present();
  }

  onImageError(event: any) {
    // Set a fallback image when the original fails to load
    event.target.src = 'assets/images/placeholder-product.svg';
  }

  async addToCart() {
    if (!this.product) return;

    // Check for vendor conflict before adding to cart
    const currentCart = await firstValueFrom(this.cartService.getCartItems().pipe(take(1)));
    if (currentCart && currentCart.length > 0) {
      const existingVendorId = currentCart[0].vendorId;
      const existingVendorName = currentCart[0].vendorName || 'another vendor';
      
      if (existingVendorId !== this.product.vendorId) {
        // Different vendor - show alert
        const alert = await this.alertController.create({
          header: 'Vendor Restriction',
          subHeader: 'One Vendor Per Transaction',
          message: `You can only make a transaction from one vendor at a time. Your cart currently contains products from ${existingVendorName}. To add this product from ${this.product.vendorName || 'this vendor'}, you'll need to clear your current cart first.`,
          cssClass: 'vendor-alert',
          buttons: [
            {
              text: 'Clear Cart & Add',
              handler: async () => {
                await firstValueFrom(this.cartService.clearCart());
                this.cartService.addToCart(this.product!, this.quantity).subscribe(success => {
                  if (success) {
                    this.isInCart = true;
                    this.showToast('Product added to cart!', 'success');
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

    // Product vendor matches or cart is empty, proceed with adding
    this.cartService.addToCart(this.product, this.quantity).subscribe(success => {
      if (success) {
        this.isInCart = true;
        this.showToast('Product added to cart!', 'success');
      } else {
        this.showToast('Failed to add product to cart', 'danger');
      }
    });
  }

  async buyNow() {
    if (!this.product) return;

    // Check if product is already in cart - if so, just go to checkout
    const currentCart = await firstValueFrom(this.cartService.getCartItems().pipe(take(1)));
    const isProductInCart = currentCart && currentCart.some(item => item.productId === this.product?.id);
    
    if (isProductInCart) {
      // Product is already in cart, just navigate to checkout
      this.router.navigate(['/checkout']);
      return;
    }

    // Product is not in cart, check for vendor conflict before adding
    if (currentCart && currentCart.length > 0) {
      const existingVendorId = currentCart[0].vendorId;
      const existingVendorName = currentCart[0].vendorName || 'another vendor';
      
      if (existingVendorId !== this.product.vendorId) {
        // Different vendor - show alert
        const alert = await this.alertController.create({
          header: 'Vendor Restriction',
          subHeader: 'One Vendor Per Transaction',
          message: `You can only make a transaction from one vendor at a time. Your cart currently contains products from ${existingVendorName}. To proceed with this purchase from ${this.product.vendorName || 'this vendor'}, you'll need to clear your current cart first.`,
          cssClass: 'vendor-alert',
          buttons: [
            {
              text: 'Clear Cart & Buy',
              handler: async () => {
                await firstValueFrom(this.cartService.clearCart());
                this.cartService.addToCart(this.product!, this.quantity).subscribe(success => {
                  if (success) {
                    this.router.navigate(['/checkout']);
                  } else {
                    this.showToast('Failed to add product to cart', 'danger');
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

    // Product vendor matches or cart is empty, proceed with adding
    this.cartService.addToCart(this.product, this.quantity).subscribe(success => {
      if (success) {
        this.router.navigate(['/checkout']);
      } else {
        this.showToast('Failed to add product to cart', 'danger');
      }
    });
  }

  toggleFavorite() {
    this.isFavorite = !this.isFavorite;
    this.showToast(
      this.isFavorite ? 'Added to favorites!' : 'Removed from favorites!',
      this.isFavorite ? 'success' : 'medium'
    );
  }

  async shareProduct() {
    const actionSheet = await this.actionSheetController.create({
      header: 'Share Product',
      buttons: [
        {
          text: 'Copy Link',
          icon: 'copy-outline',
          handler: () => {
            navigator.clipboard.writeText(window.location.href);
            this.showToast('Link copied to clipboard!', 'success');
          }
        },
        {
          text: 'Share via WhatsApp',
          icon: 'logo-whatsapp',
          handler: () => {
            const message = `Check out this product: ${this.product?.name} - LSL ${this.product?.price}`;
            window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
          }
        },
        {
          text: 'Cancel',
          icon: 'close',
          role: 'cancel'
        }
      ]
    });
    await actionSheet.present();
  }

  async reportProduct() {
    // Check if user is logged in
    if (!this.currentUserId) {
      await this.showToast('Please log in to report a product.', 'warning');
      return;
    }

    // Check if product exists
    if (!this.product) {
      await this.showToast('Product information not available.', 'danger');
      return;
    }

    // Get vendor ID (the user being reported - owner of the product)
    const reportedUserId = this.product.vendorId;
    if (!reportedUserId) {
      await this.showToast('Unable to identify product owner.', 'danger');
      return;
    }

    // Open the professional report modal
    const modal = await this.modalController.create({
      component: ProductReportModalComponent,
      componentProps: {
        data: {
          productName: this.product.name,
          productId: this.product.id,
          reportedUserId: reportedUserId, // The owner of the product
          defaultType: 'report', // Default to 'report' as per user requirement
          userRole: this.currentUserRole || 'customer' // Pass user role to modal
        } as ProductReportModalData
      },
      cssClass: 'product-report-modal'
    });

    await modal.present();

    const { data } = await modal.onDidDismiss();
    
    if (data && data.confirmed) {
      await this.submitReport(data as ProductReportResult, reportedUserId);
    }
  }

  private async submitReport(reportData: ProductReportResult, reportedUserId: string) {
    if (!this.product || !this.currentUserId) {
      await this.showToast('Unable to submit report. Missing information.', 'danger');
      return;
    }

    // Format the reason to include product information (without specifying report type)
    const formattedReason = `Product: "${this.product.name}" (ID: ${this.product.id}) | Reason: ${reportData.reason}`;

    try {
      const success = await this.supabaseService.submitProductReport(
        reportedUserId, // The owner of the product
        formattedReason,
        reportData.type
      );

      if (success) {
        await this.showToast('Report submitted successfully. Thank you for helping us maintain a safe marketplace!', 'success');
      } else {
        await this.showToast('Failed to submit report. Please try again.', 'danger');
      }
    } catch (error) {
      console.error('Error submitting report:', error);
      await this.showToast('An error occurred. Please try again later.', 'danger');
    }
  }

  goToVendor() {
    if (this.product) {
      this.router.navigate(['/vendor-details', this.product.vendorId]);
    }
  }

  goToRelatedProduct(productId: string) {
    this.router.navigate(['/product-details'], { queryParams: { id: productId } });
  }

  goBack() {
    this.router.navigate(['/all-products']);
  }

  goToCart() {
    this.router.navigate(['/cartlist']);
  }

  // Color and Size Selection Methods
  selectColor(color: string) {
    this.selectedColor = color;
    this.showToast(`Selected color: ${color}`, 'success');
  }

  selectSize(size: string) {
    if (this.isSizeAvailable(size)) {
      this.selectedSize = size;
      this.showToast(`Selected size: ${size}`, 'success');
    } else {
      this.showToast('This size is not available', 'warning');
    }
  }

  isSizeAvailable(size: string): boolean {
    // Check if size is available in stock
    // This could be enhanced with actual stock checking logic
    return true;
  }

  getColorValue(color: string): string {
    // Map color names to actual color values
    const colorMap: { [key: string]: string } = {
      'Red': '#ff0000',
      'Blue': '#0000ff',
      'Green': '#008000',
      'Black': '#000000',
      'White': '#ffffff',
      'Yellow': '#ffff00',
      'Purple': '#800080',
      'Orange': '#ffa500',
      'Pink': '#ffc0cb',
      'Brown': '#a52a2a',
      'Gray': '#808080',
      'Navy': '#000080'
    };
    return colorMap[color] || '#cccccc';
  }

  async showSizeGuide() {
    if (this.product?.sizeGuide) {
      const alert = await this.alertController.create({
        header: 'Size Guide',
        message: this.product.sizeGuide,
        buttons: ['OK']
      });
      await alert.present();
    }
  }

  private async showToast(message: string, color: string) {
    const toast = await this.toastController.create({
      message,
      duration: 2000,
      position: 'bottom',
      color
    });
    await toast.present();
  }

  getDiscountPercentage(): number | null {
    if (this.product && this.product.originalPrice && this.product.originalPrice > this.product.price) {
      const discount = ((this.product.originalPrice - this.product.price) / this.product.originalPrice) * 100;
      return Math.round(discount);
    }
    return null;
  }

  hasDiscount(): boolean {
    return this.getDiscountPercentage() !== null;
  }

  // Review submission
  setNewRating(rating: number) {
    this.newRating = rating;
  }

  async submitReview() {
    if (!this.currentUserId || !this.product) {
      await this.showToast('Please log in to review.', 'warning');
      return;
    }
    if (this.newRating < 1 || this.newRating > 5) {
      await this.showToast('Please select a rating (1-5).', 'warning');
      return;
    }
    this.submittingReview = true;
    try {
      const ok = await this.supabaseService.upsertReview(
        this.product.id,
        this.currentUserId,
        this.newRating,
        (this.newComment || '').trim()
      );
      if (!ok) throw new Error('Review not saved');
      await this.showToast('Review submitted!', 'success');
      // Reset input and refresh reviews
      this.newRating = 0;
      this.newComment = '';
      this.loadReviews(this.product.id);
    } catch (err) {
      await this.showToast('Failed to submit review. Try again.', 'danger');
    } finally {
      this.submittingReview = false;
    }
  }
}
