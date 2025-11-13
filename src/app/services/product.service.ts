import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, from } from 'rxjs';
import { Product, ProductFilter, ProductReview } from '../models/product.model';
import { FirebaseService } from './firebase.service';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private productsSubject = new BehaviorSubject<Product[]>([]);
  public products$ = this.productsSubject.asObservable();

  constructor(
    private firebaseService: FirebaseService,
    private supabaseService: SupabaseService
  ) {
    this.loadProducts();
  }

  private async loadProducts() {
    try {
      const rawProducts = await this.supabaseService.getProducts();
      // Map products to include vendor information properly
      const products = this.mapProductsWithVendor(rawProducts);
      this.productsSubject.next(products);
    } catch (error) {
      console.error('Error loading products:', error);
      this.productsSubject.next([]);
    }
  }

  // Helper method to map raw products with vendor data
  private mapProductsWithVendor(rawProducts: any[]): Product[] {
    return rawProducts.map((p: any) => {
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
        vendorId: p.vendorid || vendor.id || '',
        vendorName: vendor.firstname && vendor.lastname 
          ? `${vendor.firstname} ${vendor.lastname}`
          : vendor.firstname || vendor.lastname || 'Unknown Vendor',
        vendorEmail: vendor.email || '',
        vendorRating: 0,
        // Map database fields to Product model
        name: p.name || '',
        description: p.description || '',
        price: Number(p.price) || 0,
        originalPrice: Number(p.originalprice) || 0,
        brand: p.brand || '',
        category: p.category || '',
        colors: p.colors || [],
        sizes: p.sizes || [],
        sizeGuide: p.sizeguide || '',
        quality: p.quality || 'new' as 'new' | 'preowned' | 'old',
        quantity: Number(p.quantity) || 0,
        images: p.images || [],
        thumbnail: p.thumbnail || (p.images?.[0] || 'assets/images/placeholder-product.svg'),
        inStock: p.instock ?? true,
        deliveryOptions: deliveryOptions,
        customFields: p.customfields || {},
        createdAt: new Date(p.createdat || Date.now()),
        updatedAt: new Date(p.updatedat || Date.now()),
        // Default values for Product interface
        rating: 0,
        reviewCount: 0,
        stock: Number(p.quantity) || 0,
        sku: '',
        status: 'active',
        discount: 0
      };
    });
  }

  // // Upload product images to Supabase
  // async uploadProductImages(files: File[]): Promise<string[]> {
  //   try {
  //     return await this.supabaseService.uploadMultipleImages(files, 'images', 'products');
  //   } catch (error) {
  //     console.error('Error uploading product images:', error);
  //     throw error;
  //   }
  // }

  // // Delete product images from Supabase
  // async deleteProductImages(imageUrls: string[]): Promise<boolean> {
  //   try {
  //     return await this.supabaseService.deleteMultipleImages(imageUrls, 'images');
  //   } catch (error) {
  //     console.error('Error deleting product images:', error);
  //     return false;
  //   }
  // }

  private mockProducts: Product[] = [
    {
      id: '1',
      name: 'Samsung Galaxy A12',
      description: 'Latest smartphone with advanced features and long-lasting battery',
      price: 2500,
      originalPrice: 3000,
      category: 'electronics',
      subcategory: 'smartphones',
      brand: 'Samsung',
      images: ['https://picsum.photos/400/400?random=1', 'https://picsum.photos/400/400?random=11'],
      thumbnail: 'https://picsum.photos/200/200?random=1',
      rating: 4.5,
      reviewCount: 128,
      stock: 15,
      quantity: 15,
      sku: 'SAM-A12-001',
      condition: 'new',
      quality: 'new',
      inStock: true,
      weight: 0.2,
      dimensions: { length: 15, width: 7, height: 0.8 },
      tags: ['smartphone', 'android', 'camera', 'battery'],
      isActive: true,
      isFeatured: true,
      vendorId: 'vendor1',
      vendorName: 'TechStore Pro',
      vendorRating: 4.8,
      createdAt: new Date('2024-01-15'),
      updatedAt: new Date('2024-01-15'),
      specifications: {
        'Screen Size': '6.5 inches',
        'RAM': '4GB',
        'Storage': '64GB',
        'Camera': '48MP',
        'Battery': '5000mAh'
      },
      deliveryOptions: {
        delivers: true,
        deliveryAmount: 50,
        deliveryTime: '2-3 days'
      },
      shippingInfo: {
        freeShipping: true,
        shippingCost: 0,
        estimatedDays: 2
      }
    },
    {
      id: '2',
      name: 'Nike Air Max 270',
      description: 'Comfortable running shoes with modern design',
      price: 1200,
      category: 'fashion',
      subcategory: 'shoes',
      brand: 'Nike',
      images: ['https://picsum.photos/400/400?random=2', 'https://picsum.photos/400/400?random=12'],
      thumbnail: 'https://picsum.photos/200/200?random=2',
      rating: 4.2,
      reviewCount: 89,
      stock: 8,
      quantity: 8,
      sku: 'NIKE-AM270-001',
      condition: 'new',
      quality: 'new',
      inStock: true,
      weight: 0.8,
      dimensions: { length: 30, width: 20, height: 10 },
      tags: ['shoes', 'running', 'sports', 'comfortable'],
      isActive: true,
      isFeatured: false,
      vendorId: 'vendor2',
      vendorName: 'Sports Central',
      vendorRating: 4.6,
      createdAt: new Date('2024-01-10'),
      updatedAt: new Date('2024-01-10'),
      deliveryOptions: {
        delivers: true,
        deliveryAmount: 30,
        deliveryTime: '1-2 days'
      },
      shippingInfo: {
        freeShipping: false,
        shippingCost: 50,
        estimatedDays: 3
      }
    },
    {
      id: '3',
      name: 'Wooden Dining Chair',
      description: 'Elegant wooden chair perfect for dining room',
      price: 800,
      category: 'home',
      subcategory: 'furniture',
      brand: 'Ikea',
      images: ['https://picsum.photos/400/400?random=3', 'https://picsum.photos/400/400?random=13'],
      thumbnail: 'https://picsum.photos/200/200?random=3',
      rating: 4.7,
      reviewCount: 45,
      stock: 12,
      quantity: 12,
      sku: 'IKEA-WDC-001',
      condition: 'new',
      quality: 'new',
      inStock: true,
      weight: 5.2,
      dimensions: { length: 45, width: 40, height: 85 },
      tags: ['furniture', 'wooden', 'dining', 'chair'],
      isActive: true,
      isFeatured: true,
      vendorId: 'vendor3',
      vendorName: 'Home Decor Plus',
      vendorRating: 4.9,
      createdAt: new Date('2024-01-08'),
      updatedAt: new Date('2024-01-08'),
      deliveryOptions: {
        delivers: true,
        deliveryAmount: 80,
        deliveryTime: '3-5 days'
      },
      shippingInfo: {
        freeShipping: false,
        shippingCost: 100,
        estimatedDays: 5
      }
    },
    {
      id: '4',
      name: 'LEGO Creator Set',
      description: 'Creative building set for kids and adults',
      price: 500,
      category: 'toys',
      subcategory: 'building',
      brand: 'LEGO',
      images: ['https://picsum.photos/400/400?random=4', 'https://picsum.photos/400/400?random=14'],
      thumbnail: 'https://picsum.photos/200/200?random=4',
      rating: 4.8,
      reviewCount: 67,
      stock: 25,
      quantity: 25,
      sku: 'LEGO-CS-001',
      condition: 'new',
      quality: 'new',
      inStock: true,
      weight: 0.5,
      dimensions: { length: 25, width: 20, height: 5 },
      tags: ['toys', 'building', 'creative', 'kids'],
      isActive: true,
      isFeatured: false,
      vendorId: 'vendor4',
      vendorName: 'Toy World',
      vendorRating: 4.7,
      createdAt: new Date('2024-01-05'),
      updatedAt: new Date('2024-01-05'),
      deliveryOptions: {
        delivers: true,
        deliveryAmount: 25,
        deliveryTime: '1-2 days'
      },
      shippingInfo: {
        freeShipping: true,
        shippingCost: 0,
        estimatedDays: 2
      }
    },
    {
      id: '5',
      name: 'Bluetooth Headphones',
      description: 'Wireless headphones with noise cancellation',
      price: 600,
      category: 'electronics',
      subcategory: 'audio',
      brand: 'Sony',
      images: ['https://picsum.photos/400/400?random=5', 'https://picsum.photos/400/400?random=15'],
      thumbnail: 'https://picsum.photos/200/200?random=5',
      rating: 4.3,
      reviewCount: 92,
      stock: 20,
      quantity: 20,
      sku: 'SONY-BH-001',
      condition: 'new',
      quality: 'new',
      inStock: true,
      weight: 0.3,
      dimensions: { length: 20, width: 15, height: 8 },
      tags: ['headphones', 'bluetooth', 'wireless', 'audio'],
      isActive: true,
      isFeatured: true,
      vendorId: 'vendor1',
      vendorName: 'TechStore Pro',
      vendorRating: 4.8,
      createdAt: new Date('2024-01-12'),
      updatedAt: new Date('2024-01-12'),
      deliveryOptions: {
        delivers: true,
        deliveryAmount: 40,
        deliveryTime: '2-3 days'
      },
      shippingInfo: {
        freeShipping: true,
        shippingCost: 0,
        estimatedDays: 1
      }
    }
  ];

  getProducts(): Observable<Product[]> {
    return this.products$;
  }

  async getProductById(id: string): Promise<Product | null> {
    try {
      // Get product directly from Supabase by ID for better performance
      const rawProduct = await this.supabaseService.getProductAndVendorDetailsById(id);
      if (!rawProduct) return null;
      
      // Map vendor information
      const vendor = rawProduct.vendor || {};
      
      // Map delivery options
      const deliveryOptions = {
        delivers: rawProduct.delivers ?? false,
        deliveryAmount: Number(rawProduct.deliveryamount) || 0,
        deliveryTime: rawProduct.deliverytime || ''
      };
      
      return {
        id: String(rawProduct.id),
        vendorId: rawProduct.vendorid || vendor.id || '',
        vendorName: vendor.firstname && vendor.lastname 
          ? `${vendor.firstname} ${vendor.lastname}`
          : vendor.firstname || vendor.lastname || 'Unknown Vendor',
        vendorEmail: vendor.email || '',
        vendorRating: 0,
        // Map database fields to Product model
        name: rawProduct.name || '',
        description: rawProduct.description || '',
        price: Number(rawProduct.price) || 0,
        originalPrice: Number(rawProduct.originalprice) || 0,
        brand: rawProduct.brand || '',
        category: rawProduct.category || '',
        colors: rawProduct.colors || [],
        sizes: rawProduct.sizes || [],
        sizeGuide: rawProduct.sizeguide || '',
        quality: rawProduct.quality || 'new' as 'new' | 'preowned' | 'old',
        quantity: Number(rawProduct.quantity) || 0,
        images: rawProduct.images || [],
        thumbnail: rawProduct.thumbnail || (rawProduct.images?.[0] || 'assets/images/placeholder-product.svg'),
        inStock: rawProduct.instock ?? true,
        deliveryOptions: deliveryOptions,
        customFields: rawProduct.customfields || {},
        createdAt: new Date(rawProduct.createdat || rawProduct.created_at || Date.now()),
        updatedAt: new Date(rawProduct.updatedat || rawProduct.updated_at || Date.now()),
        // Default values for Product interface
        rating: Number(rawProduct.rating) || 0,
        reviewCount: Number(rawProduct.reviewcount) || 0,
        stock: Number(rawProduct.quantity) || 0,
        sku: rawProduct.sku || '',
        status: rawProduct.status || 'active',
        discount: Number(rawProduct.discount) || 0
      };
    } catch (error) {
      console.error('Error getting product:', error);
      return null;
    }
  }

  async getFeaturedProducts(): Promise<Product[]> {
    try {
      const rawProducts = await this.supabaseService.getProducts();
      const products = this.mapProductsWithVendor(rawProducts);
      return products.filter(p => p.isFeatured);
    } catch (error) {
      console.error('Error getting featured products:', error);
      return [];
    }
  }

  async getProductsByCategory(category: string): Promise<Product[]> {
    try {
      const rawProducts = await this.supabaseService.getProducts();
      const products = this.mapProductsWithVendor(rawProducts);
      return products.filter(p => p.category === category);
    } catch (error) {
      console.error('Error getting products by category:', error);
      return [];
    }
  }

  async searchProducts(query: string): Promise<Product[]> {
    try {
      const rawProducts = await this.supabaseService.getProducts();
      const products = this.mapProductsWithVendor(rawProducts);
      return products.filter(p =>
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.description.toLowerCase().includes(query.toLowerCase()) ||
        p.brand?.toLowerCase().includes(query.toLowerCase())
      );
    } catch (error) {
      console.error('Error searching products:', error);
      return [];
    }
  }

  filterProducts(filter: ProductFilter): Observable<Product[]> {
    return from(this.getFilteredProducts(filter));
  }

  private async getFilteredProducts(filter: ProductFilter): Promise<Product[]> {
    try {
      const products = await this.supabaseService.getProducts();
      let filtered = [...products];

    if (filter.category && filter.category !== 'all') {
      filtered = filtered.filter(p => p.category === filter.category);
    }

    // if (filter.subcategory) {
    //   filtered = filtered.filter(p => p.subcategory === filter.subcategory);
    // }

    if (filter.brand) {
      filtered = filtered.filter(p => p.brand === filter.brand);
    }

    if (filter.minPrice !== undefined) {
      filtered = filtered.filter(p => p.price >= filter.minPrice!);
    }

    if (filter.maxPrice !== undefined) {
      filtered = filtered.filter(p => p.price <= filter.maxPrice!);
    }

    if (filter.rating !== undefined) {
      filtered = filtered.filter(p => p.rating >= filter.rating!);
    }

    if (filter.condition) {
      filtered = filtered.filter(p => p.condition === filter.condition);
    }

    if (filter.inStock) {
      filtered = filtered.filter(p => p.stock > 0);
    }

    if (filter.searchQuery) {
      const query = filter.searchQuery.toLowerCase();
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.brand?.toLowerCase().includes(query) ||
        p.tags?.some((tag: string) => tag.toLowerCase().includes(query))
      );
    }

    // Apply sorting
    if (filter.sortBy) {
      filtered.sort((a, b) => {
        let comparison = 0;
        switch (filter.sortBy) {
          case 'price':
            comparison = a.price - b.price;
            break;
          case 'rating':
            comparison = a.rating - b.rating;
            break;
          case 'newest':
            // comparison = b.created_at.getTime() - a.created_at.getTime();
            comparison = new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()

            break;
          case 'popularity':
            comparison = b.reviewCount - a.reviewCount;
            break;
        }
        return filter.sortOrder === 'desc' ? -comparison : comparison;
      });
    }

      return filtered;
    } catch (error) {
      console.error('Error filtering products:', error);
      return [];
    }
  }

  getProductReviews(productId: string): Observable<ProductReview[]> {
    return from(this.fetchProductReviews(productId));
  }

  private async fetchProductReviews(productId: string): Promise<ProductReview[]> {
    try {
      const raw = await this.supabaseService.getReviewsByProduct(productId);
      return (raw || []).map((r: any) => ({
        id: r.id,
        productId: String(r.product_id),
        userId: r.user_id,
        userName: `${r.user?.firstname || ''} ${r.user?.lastname || ''}`.trim() || 'Unknown User',
        userAvatar: r.user?.profileimageurl,
        rating: Number(r.rating) || 0,
        title: '',
        comment: r.comment || '',
        isVerified: true,
        createdAt: new Date(r.created_at || r.createdAt || Date.now()),
        helpful: Number(r.likesCount) || 0
      }));
    } catch (error) {
      console.error('Error fetching product reviews:', error);
      return [];
    }
  }

  async addProduct9(product: Omit<Product, 'id' | 'created_at' | 'updated_at'>): Promise<Product | null> {
    try {
      const productId = await this.firebaseService.createProduct(product);
      const newProduct = await this.firebaseService.getProductById(productId);
      
      // Refresh products list
      await this.loadProducts();
      
      return newProduct;
    } catch (error) {
      console.error('Error adding product:', error);
      return null;
    }
  }

  async updateProduct9(id: string, updates: Partial<Product>): Promise<Product | null> {
    try {
      await this.firebaseService.updateProduct(id, updates);
      const updatedProduct = await this.firebaseService.getProductById(id);
      
      // Refresh products list
      await this.loadProducts();
      
      return updatedProduct;
    } catch (error) {
      console.error('Error updating product:', error);
      return null;
    }
  }

}
