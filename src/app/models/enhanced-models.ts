// Enhanced User Model
export interface User {
  [x: string]: any;
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  phone: string;
  dateOfBirth?: Date;
  gender?: 'male' | 'female' | 'other';
  idType?: string;
  idNumber?: string;
  location?: string;
  profileImageUrl?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isActive: boolean;
  role: UserRole;
  addresses: Address[];
  preferences: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
  vendorProfile?: VendorProfile;
}

export interface UserPreferences {
  language: string;
  currency: string;
  notifications: {
    email: boolean;
    push: boolean;
    sms: boolean;
    marketing: boolean;
  };
  privacy: {
    profileVisibility: 'public' | 'private' | 'friends';
    showEmail: boolean;
    showPhone: boolean;
  };
  theme: 'light' | 'dark' | 'auto';
}

export type UserRole = 'customer' | 'vendor' | 'admin' | 'moderator';

export interface Address {
  id: string;
  type: 'shipping' | 'billing';
  firstName: string;
  lastName: string;
  company?: string;
  street: string;
  apartment?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  phone: string;
  isDefault: boolean;
}

export interface VendorProfile {
  businessName: string;
  businessType: string;
  description: string;
  deliveryAvailable: boolean;
  deliveryFee?: number;
  mobileMoneyNumber: string;
  mobileMoneyProvider: 'ecocash' | 'mpesa';
  rating: number;
  totalSales: number;
  joinDate: Date;
}

// Enhanced Product Model
export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  category: ProductCategory;
  subcategory?: string;
  images: string[];
  vendorId: string;
  vendorName: string;
  quality: ProductQuality;
  quantity: number;
  inStock: boolean;
  colors?: string[];
  sizes?: string[];
  customFields?: { [key: string]: any };
  deliveryAvailable: boolean;
  deliveryFee?: number;
  rating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export type ProductCategory = 'Fashion' | 'Food' | 'Vehicles' | 'Electronics' | 'Home' | 'Toys' | 'Entertainment' | 'Other';

export type ProductQuality = 'new' | 'preowned' | 'old';

// Cart and Wishlist Models
export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  productImage: string;
  price: number;
  quantity: number;
  vendorId: string;
  vendorName: string;
  selectedColor?: string;
  selectedSize?: string;
  addedAt: Date;
}

export interface Cart {
  userId: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WishlistItem {
  id: string;
  productId: string;
  productName: string;
  productImage: string;
  price: number;
  vendorId: string;
  vendorName: string;
  addedAt: Date;
}

// Order and Transaction Models
export interface Order {
  id: string;
  userId: string;
  vendorId: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingAddress: Address;
  deliveryRequired: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';

export type PaymentMethod = 'ecocash' | 'mpesa';

export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface Transaction {
  id: string;
  orderId: string;
  userId: string;
  vendorId: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionReference: string;
  mobileMoneyNumber: string;
  mobileMoneyProvider: PaymentMethod;
  createdAt: Date;
}

// Search and Filter Models
export interface SearchFilters {
  searchTerm?: string;
  category?: ProductCategory;
  priceRange?: {
    min: number;
    max: number;
  };
  vendorId?: string;
  quality?: ProductQuality;
  inStock?: boolean;
  deliveryAvailable?: boolean;
}

export interface SearchResult {
  products: Product[];
  vendors: User[];
  totalResults: number;
}

// Sales Analytics Models
export interface SalesData {
  period: string;
  totalSales: number;
  totalOrders: number;
  averageOrderValue: number;
  topProducts: { productId: string; productName: string; sales: number }[];
  salesByCategory: { category: ProductCategory; sales: number }[];
  salesByDay: { date: string; sales: number }[];
}

export interface SalesFilter {
  period: 'today' | 'yesterday' | 'week' | 'month' | 'year';
  vendorId?: string;
  category?: ProductCategory;
}

// Message Model
export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  senderName: string;
  receiverName: string;
  content: string;
  timestamp: Date;
  isRead: boolean;
  conversationId: string;
}

export interface Conversation {
  id: string;
  participants: string[];
  lastMessage: Message;
  unreadCount: number;
  createdAt: Date;
  updatedAt: Date;
}
