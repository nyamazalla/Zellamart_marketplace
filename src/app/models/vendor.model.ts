export interface Vendor {
  id: string;
  businessName: string;
  businessType: 'individual' | 'company';
  description: string;
  logo?: string;
  coverImage?: string;
  email: string;
  phone: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
  };
  rating: number;
  reviewCount: number;
  totalSales: number;
  totalProducts: number;
  isVerified: boolean;
  isActive: boolean;
  joinedDate: Date;
  categories: string[];
  socialMedia?: {
    website?: string;
    facebook?: string;
    instagram?: string;
    twitter?: string;
  };
  businessHours?: {
    [key: string]: {
      open: string;
      close: string;
      isOpen: boolean;
    };
  };
  paymentMethods: string[];
  shippingPolicy?: string;
  returnPolicy?: string;
  averageResponseTime: number; // in hours
  lastActive: Date;
}

export interface VendorReview {
  id: string;
  vendorId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  title: string;
  comment: string;
  orderId: string;
  isVerified: boolean;
  createdAt: Date;
  helpful: number;
}
