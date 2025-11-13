import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Vendor } from '../../models/vendor.model';
import { SupabaseService } from '../../services/supabase.service';

@Component({
  selector: 'app-all-vendors',
  templateUrl: './all-vendors.page.html',
  styleUrls: ['./all-vendors.page.scss'],
  standalone: false,
})
export class AllVendorsPage implements OnInit, OnDestroy {
  vendors: Vendor[] = [];
  filteredVendors: Vendor[] = [];
  searchQuery = '';
  selectedCategory = 'all';
  sortBy = 'rating';
  isLoading = true;
  private subscriptions: Subscription[] = [];

  categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'electronics', label: 'Electronics' },
    { value: 'fashion', label: 'Fashion' },
    { value: 'home', label: 'Home & Garden' },
    { value: 'food', label: 'Food & Beverages' },
    { value: 'health', label: 'Health & Beauty' },
    { value: 'sports', label: 'Sports & Outdoors' },
    { value: 'books', label: 'Books & Media' }
  ];

  sortOptions = [
    { value: 'all', label: 'All Vendors' },
    { value: 'rating', label: 'Highest Rated' },
    { value: 'newest', label: 'Newest' },
    { value: 'sales', label: 'Most Sales' },
    { value: 'products', label: 'Most Products' }
  ];



  constructor(
    private router: Router,
    private supabaseService: SupabaseService
  ) { }

  ngOnInit() {
    this.loadVendors();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  async loadVendors() {
    try {
      this.isLoading = true;
      const rawVendors = await this.supabaseService.getAllVendors();
      
      // Map raw vendors to Vendor interface
      // Filter vendors who have products and map them
      this.vendors = rawVendors
        .filter((v: any) => v.totalProducts > 0)
        .map((v: any) => this.mapToVendor(v));
      
      this.filteredVendors = [...this.vendors];
      this.isLoading = false;
      console.log(`Loaded ${this.vendors.length} vendors with products`);
    } catch (error) {
      console.error('Error loading vendors:', error);
      this.vendors = [];
      this.filteredVendors = [];
      this.isLoading = false;
      // Error is handled silently, empty state will show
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
      description: `Vendor selling ${raw.totalProducts || 0} product${(raw.totalProducts || 0) !== 1 ? 's' : ''} on ZellaMart`,
      logo: raw.profileimageurl || this.getPlaceholderImage('profile', businessName),
      coverImage: undefined,
      email: raw.email || '',
      phone: raw.phone || '',
      address: {
        street: '',
        city: raw.location || '',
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
      categories: raw.categories || [],
      socialMedia: {},
      businessHours: undefined,
      paymentMethods: ['mobile_money'],
      shippingPolicy: 'Standard shipping available',
      returnPolicy: 'Standard return policy',
      averageResponseTime: 2,
      lastActive: new Date()
    };
  }

  // Helper method to get placeholder image URL
  getPlaceholderImage(type: 'profile' | 'cover', name: string = 'Vendor'): string {
    if (type === 'profile') {
      return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=007bff&color=fff&size=200&bold=true`;
    } else {
      return `https://via.placeholder.com/800x300/007bff/ffffff?text=${encodeURIComponent(name)}`;
    }
  }

  onSearchChange(event: any) {
    this.searchQuery = event.detail.value;
    this.filterVendors();
  }

  onCategoryChange(event: any) {
    this.selectedCategory = event.detail.value;
    this.filterVendors();
  }

  onSortChange(event: any) {
    this.sortBy = event.detail.value;
    this.sortVendors();
  }

  filterVendors() {
    let filtered = [...this.vendors];

    // Filter by search query
    if (this.searchQuery) {
      filtered = filtered.filter(vendor =>
        vendor.businessName.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        vendor.description.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        (vendor.categories && vendor.categories.some(cat => cat.toLowerCase().includes(this.searchQuery.toLowerCase())))
      );
    }

    // Filter by category - show all vendors if "all" is selected
    if (this.selectedCategory !== 'all') {
      filtered = filtered.filter(vendor =>
        vendor.categories && vendor.categories.includes(this.selectedCategory)
      );
    }
    // If "all" is selected, no category filtering needed - show all vendors

    this.filteredVendors = filtered;
    this.sortVendors();
  }

  sortVendors() {
    this.filteredVendors.sort((a, b) => {
      switch (this.sortBy) {
        case 'rating':
          return b.rating - a.rating;
        case 'newest':
          return b.joinedDate.getTime() - a.joinedDate.getTime();
        case 'sales':
          return b.totalSales - a.totalSales;
        case 'products':
          return b.totalProducts - a.totalProducts;
        default:
          return 0;
      }
    });
  }

  goToVendorDetails(vendor: Vendor) {
    this.router.navigate(['/vendor-details', vendor.id]);
  }

  clearFilters() {
    this.searchQuery = '';
    this.selectedCategory = 'all';
    this.sortBy = 'rating';
    this.filteredVendors = [...this.vendors];
    this.sortVendors();
  }

  getVendorStatus(vendor: Vendor): string {
    if (!vendor.isActive) return 'Inactive';
    const now = new Date();
    const lastActive = new Date(vendor.lastActive);
    const hoursSinceActive = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);
    
    if (hoursSinceActive < 1) return 'Online Now';
    if (hoursSinceActive < 24) return 'Active Today';
    return 'Recently Active';
  }

  getVendorStatusColor(vendor: Vendor): string {
    if (!vendor.isActive) return 'danger';
    const now = new Date();
    const lastActive = new Date(vendor.lastActive);
    const hoursSinceActive = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);
    
    if (hoursSinceActive < 1) return 'success';
    if (hoursSinceActive < 24) return 'warning';
    return 'medium';
  }

  // Expose Math for template use
  Math = Math;

  // Track by function for better performance
  trackByVendorId(index: number, vendor: Vendor): string {
    return vendor.id;
  }

  // Handle image loading errors
  handleImageError(event: any, type: 'profile' | 'cover', name: string = 'Vendor') {
    const target = event.target;
    if (type === 'profile') {
      target.src = this.getPlaceholderImage('profile', name);
    }
  }
}
