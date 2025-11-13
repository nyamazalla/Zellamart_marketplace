import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { LoadingController, ToastController } from '@ionic/angular';
import { ProductService } from '../../services/product.service';
import { SupabaseService } from '../../services/supabase.service';
import { Vendor, VendorReview } from '../../models/vendor.model';
import { Product } from '../../models/product.model';

@Component({
  selector: 'app-vendor-details',
  templateUrl: './vendor-details.page.html',
  styleUrls: ['./vendor-details.page.scss'],
  standalone: false,
})
export class VendorDetailsPage implements OnInit, OnDestroy {
  vendor: Vendor | null = null;
  vendorProducts: Product[] = [];
  vendorReviews: VendorReview[] = [];
  isLoading = true;
  selectedTab = 'products';
  private subscriptions: Subscription[] = [];

  // Mock vendor data - in real app, this would come from a service
  private mockVendor: Vendor = {
    id: 'vendor1',
    businessName: 'TechStore Pro',
    businessType: 'company',
    description: 'Your one-stop shop for the latest technology and electronics. We offer premium quality products with excellent customer service.',
    logo: 'https://picsum.photos/100/100?random=10',
    coverImage: 'https://picsum.photos/400/200?random=11',
    email: 'info@techstorepro.com',
    phone: '+233123456789',
    address: {
      street: '123 Tech Street',
      city: 'Accra',
      state: 'Greater Accra',
      zipCode: 'GA-001',
      country: 'Ghana',
      coordinates: { lat: 5.6037, lng: -0.1870 }
    },
    rating: 4.8,
    reviewCount: 156,
    totalSales: 1250,
    totalProducts: 45,
    isVerified: true,
    isActive: true,
    joinedDate: new Date('2023-01-15'),
    categories: ['electronics', 'computers', 'accessories'],
    socialMedia: {
      website: 'https://techstorepro.com',
      facebook: 'https://facebook.com/techstorepro',
      instagram: 'https://instagram.com/techstorepro'
    },
    businessHours: {
      monday: { open: '09:00', close: '18:00', isOpen: true },
      tuesday: { open: '09:00', close: '18:00', isOpen: true },
      wednesday: { open: '09:00', close: '18:00', isOpen: true },
      thursday: { open: '09:00', close: '18:00', isOpen: true },
      friday: { open: '09:00', close: '18:00', isOpen: true },
      saturday: { open: '10:00', close: '16:00', isOpen: true },
      sunday: { open: '10:00', close: '14:00', isOpen: false }
    },
    paymentMethods: ['mobile_money', 'bank_transfer', 'cash'],
    shippingPolicy: 'Free shipping on orders over ₵500. Standard delivery within 2-3 business days.',
    returnPolicy: '30-day return policy for unused items in original packaging.',
    averageResponseTime: 2,
    lastActive: new Date()
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private productService: ProductService,
    private supabaseService: SupabaseService,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) { }

  ngOnInit() {
    this.loadVendorData();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  async loadVendorData() {
    const vendorId = this.route.snapshot.paramMap.get('id');
    
    if (!vendorId) {
      this.router.navigate(['/all-vendors']);
      return;
    }

    try {
      this.isLoading = true;
      
      // Fetch vendor data from Supabase first (critical data)
      const rawVendor = await this.loadVendorFromSupabase(vendorId);
      
      if (rawVendor) {
        // Map and show vendor info immediately
        this.vendor = this.mapToVendor(rawVendor);
        
        // Show vendor info immediately, don't wait for products
        this.isLoading = false;
        
        // Load products and reviews in background (non-blocking)
        Promise.all([
          this.loadVendorProducts(vendorId),
          Promise.resolve(this.loadVendorReviews())
        ]).catch(error => {
          console.error('Error loading vendor products/reviews:', error);
          // Errors are handled gracefully, UI already shows vendor info
        });
      } else {
        // Vendor not found, redirect after a brief delay
        console.warn('Vendor not found:', vendorId);
        setTimeout(() => {
          this.router.navigate(['/all-vendors']);
        }, 2000);
        this.isLoading = false;
      }
    } catch (error) {
      console.error('Error loading vendor data:', error);
      this.isLoading = false;
      // Redirect on error
      setTimeout(() => {
      this.router.navigate(['/all-vendors']);
      }, 2000);
    }
  }

  private async loadVendorFromSupabase(vendorId: string): Promise<any> {
    try {
      const { data: vendor, error: vendorError } = await this.supabaseService.supabaseClient
        .from('users')
        .select('id, firstname, lastname, displayname, email, phone, location, profileimageurl, createdat')
        .eq('id', vendorId)
        .single();

      if (vendorError) throw vendorError;

      // Get product count
      const { data: products, error: productError } = await this.supabaseService.supabaseClient
        .from('products')
        .select('id', { count: 'exact' })
        .eq('vendorid', vendorId);

      if (productError) console.error('Error counting products:', productError);

      // Get sales count
      const { data: orders, error: orderError } = await this.supabaseService.supabaseClient
        .from('orders')
        .select('id', { count: 'exact' })
        .eq('vendor_id', vendorId)
        .eq('status', 'delivered');

      if (orderError) console.error('Error counting orders:', orderError);

      return {
        ...vendor,
        totalProducts: products?.length || 0,
        totalSales: orders?.length || 0
      };
    } catch (error) {
      console.error('Error loading vendor:', error);
      return null;
    }
  }

  private mapToVendor(raw: any): Vendor {
    // Use displayname if available, otherwise use firstname + lastname
    const businessName = raw.displayname || 
      `${raw.firstname || ''} ${raw.lastname || ''}`.trim() || 
      'Unknown Vendor';

    return {
      id: raw.id,
      businessName: businessName,
      businessType: 'individual',
      description: raw.totalProducts > 0 
        ? `Vendor selling ${raw.totalProducts} product${raw.totalProducts !== 1 ? 's' : ''} on ZellaMart`
        : `Vendor on ZellaMart`,
      logo: raw.profileimageurl || this.getPlaceholderImage('profile', businessName),
      coverImage: undefined, // Cover images are not currently stored in users table
      email: raw.email || '',
      phone: raw.phone || '',
      address: {
        street: '',
        city: raw.location || 'Lesotho',
        state: '',
        zipCode: '',
        country: 'Lesotho',
        coordinates: undefined
      },
      rating: 4.5,
      reviewCount: 0,
      totalSales: raw.totalSales || 0,
      totalProducts: raw.totalProducts || 0,
      isVerified: true,
      isActive: true,
      joinedDate: new Date(raw.createdat || Date.now()),
      categories: [],
      socialMedia: {},
      businessHours: undefined,
      paymentMethods: ['mobile_money'],
      shippingPolicy: 'Standard shipping available',
      returnPolicy: 'Standard return policy',
      averageResponseTime: 2,
      lastActive: new Date()
    };
  }

  private async loadVendorProducts(vendorId: string) {
    try {
      // Use getUserProducts from supabaseService
      const rawProducts = await this.supabaseService.getUserProducts(vendorId);
      
      // Map products to Product model
      this.vendorProducts = rawProducts.map((p: any) => {
        const vendor = p.vendor || {};
        
        // Map delivery options
        const deliveryOptions = {
          delivers: p.delivers ?? false,
          deliveryAmount: Number(p.deliveryamount) || 0,
          deliveryTime: p.deliverytime || ''
        };
        
        return {
          ...p,
          id: String(p.id),
          vendorId: p.vendorid || '',
          vendorName: `${vendor.firstname || ''} ${vendor.lastname || ''}`.trim() || 'Unknown Vendor',
          vendorEmail: vendor.email || '',
          vendorRating: 0,
          name: p.name || '',
          description: p.description || '',
          price: Number(p.price) || 0,
          originalPrice: Number(p.originalprice) || 0,
          brand: p.brand || '',
          category: p.category || '',
          colors: p.colors || [],
          sizes: p.sizes || [],
          sizeGuide: p.sizeguide || '',
          images: p.images || [],
          thumbnail: p.thumbnail || (p.images?.[0] || 'assets/images/placeholder-product.svg'),
          inStock: p.instock ?? true,
          quality: (p.quality || 'new') as 'new' | 'preowned' | 'old',
          quantity: Number(p.quantity) || 0,
          deliveryOptions: deliveryOptions,
          customFields: p.customfields || {},
          createdAt: new Date(p.createdat || Date.now()),
          updatedAt: new Date(p.updatedat || Date.now()),
          rating: 0,
          reviewCount: 0,
          stock: Number(p.quantity) || 0,
          sku: '',
          status: 'active',
          discount: 0
        };
      });
    } catch (error) {
      console.error('Error loading vendor products:', error);
      this.vendorProducts = [];
    }
  }

  loadVendorReviews() {
    // Mock reviews - in real app, this would come from a service
    this.vendorReviews = [
      {
        id: '1',
        vendorId: this.vendor?.id || '',
        userId: 'user1',
        userName: 'John Doe',
        userAvatar: 'https://i.pravatar.cc/150?img=1',
        rating: 5,
        title: 'Excellent service!',
        comment: 'Great products and fast delivery. Highly recommended!',
        orderId: 'order1',
        isVerified: true,
        createdAt: new Date('2024-01-20'),
        helpful: 12
      },
      {
        id: '2',
        vendorId: this.vendor?.id || '',
        userId: 'user2',
        userName: 'Jane Smith',
        userAvatar: 'https://i.pravatar.cc/150?img=2',
        rating: 4,
        title: 'Good quality products',
        comment: 'Products are as described. Delivery was a bit slow but overall satisfied.',
        orderId: 'order2',
        isVerified: true,
        createdAt: new Date('2024-01-18'),
        helpful: 8
      }
    ];
  }

  goToProduct(productId: string) {
    this.router.navigate(['/product-details'], { queryParams: { id: productId } });
  }

  contactVendor() {
    if (this.vendor) {
      // In a real app, this would open a chat or contact form
      window.open(`tel:${this.vendor.phone}`);
    }
  }

  followVendor() {
    // In a real app, this would toggle follow status
    console.log('Following vendor:', this.vendor?.businessName);
  }

  shareVendor() {
    if (this.vendor) {
      const message = `Check out ${this.vendor.businessName} on ZellaMart!`;
      if (navigator.share) {
        navigator.share({
          title: this.vendor.businessName,
          text: message,
          url: window.location.href
        });
      } else {
        navigator.clipboard.writeText(window.location.href);
      }
    }
  }

  reportVendor() {
    // In a real app, this would open a report form
    console.log('Reporting vendor:', this.vendor?.businessName);
  }

  getCurrentDay(): string {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[new Date().getDay()];
  }

  isVendorOpen(): boolean {
    if (!this.vendor?.businessHours) return true;
    const currentDay = this.getCurrentDay();
    const todayHours = this.vendor.businessHours[currentDay];
    return todayHours?.isOpen || false;
  }

  getNextOpenTime(): string {
    if (!this.vendor?.businessHours) return '';
    const currentDay = this.getCurrentDay();
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    
    for (let i = 1; i <= 7; i++) {
      const nextDayIndex = (days.indexOf(currentDay) + i) % 7;
      const nextDay = days[nextDayIndex];
      const nextDayHours = this.vendor.businessHours![nextDay];
      
      if (nextDayHours?.isOpen) {
        return `${dayNames[nextDayIndex]} at ${nextDayHours.open}`;
      }
    }
    return '';
  }

  goBack() {
    this.router.navigate(['/all-vendors']);
  }

  getPaymentIcon(method: string): string {
    const icons: { [key: string]: string } = {
      'mobile_money': 'phone-portrait-outline',
      'bank_transfer': 'card-outline',
      'cash': 'cash-outline',
      'credit_card': 'card-outline'
    };
    return icons[method] || 'card-outline';
  }

  async startChatWithVendor() {
    if (!this.vendor) return;

    const loader = await this.loadingController.create({
      message: 'Starting conversation...'
    });
    await loader.present();

    try {
      // Get current user
      const userData = localStorage.getItem('zellamart_user');
      if (!userData) {
        throw new Error('User not logged in');
      }

      const user = JSON.parse(userData);
      const currentUserId = user?.uid || user?.id;

      if (!currentUserId) {
        throw new Error('User ID not found');
      }

      // Get or create conversation
      const conversation = await this.supabaseService.getOrCreateConversation(
        currentUserId,
        this.vendor.id
      );

      if (conversation) {
        await loader.dismiss();
        this.router.navigate(['/conversation', conversation.id]);
      } else {
        throw new Error('Failed to create conversation');
      }
    } catch (error: any) {
      await loader.dismiss();
      const toast = await this.toastController.create({
        message: error.message || 'Failed to start conversation',
        duration: 2000,
        color: 'danger'
      });
      await toast.present();
    }
  }

  // Helper method to get placeholder image URL
  getPlaceholderImage(type: 'profile' | 'cover', name: string = 'Vendor'): string {
    if (type === 'profile') {
      return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=007bff&color=fff&size=200&bold=true`;
    } else {
      return `https://via.placeholder.com/800x300/007bff/ffffff?text=${encodeURIComponent(name)}`;
    }
  }

  // Handle image loading errors
  handleImageError(event: any, type: 'profile' | 'cover', name: string = 'Vendor') {
    const target = event.target;
    if (type === 'profile') {
      target.src = this.getPlaceholderImage('profile', name);
    } else {
      target.src = this.getPlaceholderImage('cover', name);
    }
  }
}
