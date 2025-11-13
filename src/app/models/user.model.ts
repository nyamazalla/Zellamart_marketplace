export interface User {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  avatar?: string;
  phone?: string;
  dateOfBirth?: Date;
  gender?: 'male' | 'female' | 'other';
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  isActive?: boolean;
  role?: UserRole;
  addresses?: Address[];
  preferences?: UserPreferences;
  createdAt?: Date;
  updatedAt?: Date;
  lastLoginAt?: Date;
  vendorProfile?: any; // Will be properly typed when Vendor interface is available
  // Supabase snake_case fields (optional for compatibility)
  uid?: string;
  firstname?: string;
  lastname?: string;
  full_name?: string;
  profileImageUrl?: string;
  profileimageurl?: string;
  isemailverified?: boolean;
  isphoneverified?: boolean;
  isactive?: boolean;
  createdat?: Date;
  updatedat?: Date;
  lastloginat?: Date;
  [key: string]: any; // Index signature for additional dynamic properties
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

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  productImage: string;
  price: number;
  quantity: number;
  vendorId: string;
  vendorName: string;
  addedAt: Date;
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
