export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  category: string;
  subcategory?: string;
  brand?: string;
  images: string[];
  thumbnail: string;
  rating: number;
  reviewCount: number;
  stock: number;
  quantity: number;
  sku?: string;
  condition?: 'new' | 'used' | 'refurbished';
  quality: 'new' | 'preowned' | 'old';
  colors?: string[];
  sizes?: string[];
  sizeGuide?: string;
  weight?: number;
  dimensions?: {
    length: number;
    width: number;
    height: number;
  };
  tags?: string[];
  isActive?: boolean;
  isFeatured?: boolean;
  inStock: boolean;
  vendorId: string;
  vendorName: string;
  vendorEmail?: string;
  vendorRating: number;
  createdAt: Date;
  updatedAt: Date;
  specifications?: { [key: string]: string };
  customFields?: { [key: string]: string };
  deliveryOptions?: {
    delivers: boolean;
    deliveryAmount?: number;
    deliveryTime?: string;
  };
  shippingInfo?: {
    freeShipping: boolean;
    shippingCost: number;
    estimatedDays: number;
  };

  discount?: number;
  status?: string;
}

export interface ProductT {
  id: string;
  vendorid: string;
  name: string;
  description: string;
  price: number;
  originalPrice: number;
  brand: string;
  category: string;
  colors: string[];
  sizes: string[];
  sizeGuide: string;
  delivers: boolean;
  deliveryAmount: number;
  deliveryTime: string;
  customFields: any;
  images: string[];
  thumbnail?: string;
  instock?: boolean;
  quality?: string;
  quantity?: number;
  createdAt?: Date;
  updatedAt?: Date;

  // add these as optional
  rating?: number;
  reviewCount?: number;
  stock?: number;
  inStock?: boolean;
  discount?: number;
  sku?: string;
  status?: string;
}

export interface ProductFilter {
  category?: string;
  subcategory?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  condition?: string;
  inStock?: boolean;
  searchQuery?: string;
  sortBy?: 'price' | 'rating' | 'newest' | 'popularity';
  sortOrder?: 'asc' | 'desc';
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  title: string;
  comment: string;
  images?: string[];
  isVerified: boolean;
  createdAt: Date;
  helpful: number;
  isLiked?: boolean;
}
