import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { BehaviorSubject, Observable } from 'rxjs';

export interface AdminStats {
  totalUsers: number;
  totalVendors: number;
  totalProducts: number;
  totalOrders: number;
  totalRevenue: number;
  pendingProducts: number;
  pendingVendors: number;
  activeUsers: number;
  totalReviews: number;
}

export interface UserManagement {
  id: string;
  email: string;
  firstname: string;
  lastname: string;
  displayname: string;
  role: string;
  isactive: boolean;
  isemailverified: boolean;
  createdat: string;
  profileimageurl?: string;
  totalOrders?: number;
  totalSpent?: number;
}

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private statsSubject = new BehaviorSubject<AdminStats | null>(null);
  public stats$ = this.statsSubject.asObservable();

  constructor(private supabaseService: SupabaseService) {}

  /**
   * Get comprehensive admin statistics
   */
  async getAdminStats(): Promise<AdminStats> {
    try {
      const [users, vendors, products, orders, reviews] = await Promise.all([
        this.supabaseService.supabaseClient
          .from('users')
          .select('id, isactive, role', { count: 'exact', head: false }),
        this.supabaseService.supabaseClient
          .from('users')
          .select('id', { count: 'exact', head: false })
          .eq('role', 'vendor'),
        this.supabaseService.supabaseClient
          .from('products')
          .select('id, instock', { count: 'exact', head: false }),
        this.supabaseService.supabaseClient
          .from('orders')
          .select('id, total, payment_status'),
        this.supabaseService.supabaseClient
          .from('reviews')
          .select('id', { count: 'exact', head: true })
      ]);

      const totalRevenue = (orders.data || [])
        .filter(o => o.payment_status === 'paid')
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

      const stats: AdminStats = {
        totalUsers: users.data?.length || 0,
        totalVendors: vendors.data?.length || 0,
        totalProducts: products.data?.length || 0,
        totalOrders: orders.data?.length || 0,
        totalRevenue: totalRevenue,
        pendingProducts: 0, // Will be implemented based on product approval system
        pendingVendors: 0, // Will be implemented based on vendor verification
        activeUsers: users.data?.filter(u => u.isactive).length || 0,
        totalReviews: reviews.count || 0
      };

      this.statsSubject.next(stats);
      return stats;
    } catch (error) {
      console.error('Error fetching admin stats:', error);
      throw error;
    }
  }

  /**
   * Get all users with management details
   */
  async getAllUsersForManagement(): Promise<UserManagement[]> {
    try {
      const { data: users, error } = await this.supabaseService.supabaseClient
        .from('users')
        .select('id, email, firstname, lastname, displayname, role, isactive, isemailverified, createdat, profileimageurl')
        .order('createdat', { ascending: false });

      if (error) throw error;

      // Get order statistics for each user
      const usersWithStats = await Promise.all(
        (users || []).map(async (user) => {
          const { data: userOrders } = await this.supabaseService.supabaseClient
            .from('orders')
            .select('total, payment_status')
            .eq('user_id', user.id);

          const totalSpent = (userOrders || [])
            .filter(o => o.payment_status === 'paid')
            .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

          return {
            ...user,
            totalOrders: userOrders?.length || 0,
            totalSpent: totalSpent
          } as UserManagement;
        })
      );

      return usersWithStats;
    } catch (error) {
      console.error('Error fetching users for management:', error);
      return [];
    }
  }

  /**
   * Update user status (activate/deactivate)
   */
  async updateUserStatus(userId: string, isActive: boolean): Promise<boolean> {
    try {
      const { error } = await this.supabaseService.supabaseClient
        .from('users')
        .update({ isactive: isActive })
        .eq('id', userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error updating user status:', error);
      return false;
    }
  }

  /**
   * Block user account - updates accountstatus, blockedat, and reason
   */
  async blockUser(userId: string, reason?: string): Promise<boolean> {
    try {
      const updateData: any = {
        accountstatus: 'blocked',
        blockedat: new Date().toISOString(),
        isactive: false
      };
      
      if (reason) {
        updateData.reason = reason;
      }

      const { error } = await this.supabaseService.supabaseClient
        .from('users')
        .update(updateData)
        .eq('id', userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error blocking user:', error);
      return false;
    }
  }

  /**
   * Unblock user account - clears blocked status
   */
  async unblockUser(userId: string): Promise<boolean> {
    try {
      const { error } = await this.supabaseService.supabaseClient
        .from('users')
        .update({
          accountstatus: 'active',
          blockedat: null,
          reason: null,
          isactive: true
        })
        .eq('id', userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error unblocking user:', error);
      return false;
    }
  }

  /**
   * Deactivate user account - updates accountstatus, deactivatedat, and reason
   */
  async deactivateUser(userId: string, reason?: string): Promise<boolean> {
    try {
      const updateData: any = {
        accountstatus: 'deactivated',
        deactivatedat: new Date().toISOString(),
        isactive: false
      };
      
      if (reason) {
        updateData.reason = reason;
      }

      const { error } = await this.supabaseService.supabaseClient
        .from('users')
        .update(updateData)
        .eq('id', userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error deactivating user:', error);
      return false;
    }
  }

  /**
   * Reactivate user account - clears deactivated status
   */
  async reactivateUser(userId: string): Promise<boolean> {
    try {
      const { error } = await this.supabaseService.supabaseClient
        .from('users')
        .update({
          accountstatus: 'active',
          deactivatedat: null,
          reason: null,
          isactive: true
        })
        .eq('id', userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error reactivating user:', error);
      return false;
    }
  }

  /**
   * Update user role
   */
  async updateUserRole(userId: string, role: string): Promise<boolean> {
    try {
      const { error } = await this.supabaseService.supabaseClient
        .from('users')
        .update({ role: role })
        .eq('id', userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error updating user role:', error);
      return false;
    }
  }

  /**
   * Get all vendors with details
   */
  async getAllVendorsForManagement(): Promise<any[]> {
    try {
      const { data: vendors, error } = await this.supabaseService.supabaseClient
        .from('users')
        .select('id, email, firstname, lastname, displayname, role, isactive, isemailverified, createdat, profileimageurl, accountstatus, blockedat, deactivatedat, reason')
        .eq('role', 'vendor')
        .order('createdat', { ascending: false });

      if (error) throw error;

      // Get additional vendor stats
      const vendorsWithDetails = await Promise.all(
        (vendors || []).map(async (vendor) => {
          const { data: orders } = await this.supabaseService.supabaseClient
            .from('orders')
            .select('total, payment_status, status')
            .eq('vendor_id', vendor.id);

          const totalRevenue = (orders || [])
            .filter(o => o.payment_status === 'paid')
            .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

          const pendingOrders = (orders || []).filter(o => 
            o.status === 'pending' || o.status === 'processing'
          ).length;

          return {
            ...vendor,
            totalRevenue,
            pendingOrders,
            completedOrders: (orders || []).filter(o => o.status === 'delivered').length
          };
        })
      );

      return vendorsWithDetails;
    } catch (error) {
      console.error('Error fetching vendors for management:', error);
      return [];
    }
  }

  /**
   * Get all alerted users (warned and reported users)
   */
  async getAlertedUsers(): Promise<any[]> {
    try {
      const alertedUsers: Map<string, any> = new Map();
  
      // 1. Fetch users with reason in the 'users' table
      const { data: warnedUsers, error: warnedError } = await this.supabaseService.supabaseClient
        .from('users')
        .select('id, email, firstname, lastname, displayname, role, isactive, isemailverified, createdat, profileimageurl, accountstatus, blockedat, deactivatedat, reason')
        .not('reason', 'is', null)
        .order('createdat', { ascending: false });
  
      if (!warnedError && warnedUsers) {
        warnedUsers.forEach(user => {
          alertedUsers.set(user.id, {
            ...user,
            alertTypes: ['warned'],
            alertReason: user.reason,
            alertDate: user.blockedat || user.deactivatedat || user.createdat,
            reportCount: 0
          });
        });
      }
  
      // 2. Fetch warnings from 'warnings' table
      try {
        const { data: warnings, error: warningsError } = await this.supabaseService.supabaseClient
          .from('warnings')
          .select('*, user:users!warnings_user_id_fkey(id, email, firstname, lastname, displayname, role, isactive, profileimageurl, createdat)')
          .order('created_at', { ascending: false });
  
        if (!warningsError && warnings) {
          warnings.forEach((warning: any) => {
            if (!warning.user) return;
            const existing = alertedUsers.get(warning.user.id);
            if (existing) {
              existing.alertTypes.push('warned');
              existing.warningLevel = warning.level;
              existing.warningMessage = warning.message;
              existing.alertDate = warning.created_at;
            } else {
              alertedUsers.set(warning.user.id, {
                ...warning.user,
                alertTypes: ['warned'],
                alertReason: warning.message,
                alertDate: warning.created_at,
                warningLevel: warning.level,
                warningMessage: warning.message,
                warningId: warning.id,
                reportCount: 0
              });
            }
          });
        }
      } catch (err) {
        console.log('Warnings table not found, skipping...');
      }
  
      // 3. Fetch reports from 'user_reports' table
      try {
        const { data: reports, error: reportsError } = await this.supabaseService.supabaseClient
          .from('user_reports')
          .select('*, reported_user:users!user_reports_user_id_fkey(id, email, firstname, lastname, displayname, role, isactive, profileimageurl, createdat)')
          .order('created_at', { ascending: false });
  
        if (!reportsError && reports) {
          reports.forEach((report: any) => {
            if (!report.reported_user) return;
            const existing = alertedUsers.get(report.reported_user.id);
            if (existing) {
              existing.alertTypes.push('reported');
              existing.reportCount = (existing.reportCount || 0) + 1;
            } else {
              alertedUsers.set(report.reported_user.id, {
                ...report.reported_user,
                alertTypes: ['reported'],
                alertReason: report.reason || 'Reported by user',
                alertDate: report.created_at,
                reportCount: 1,
                reportId: report.id,
                reporterId: report.user_id // the reporter
              });
            }
          });
        }
      } catch (err) {
        console.log('User reports table not found, skipping...');
      }
  
      // 4. Convert Map to sorted array
      return Array.from(alertedUsers.values()).sort((a, b) => {
        const dateA = new Date(a.alertDate || a.createdat).getTime();
        const dateB = new Date(b.alertDate || b.createdat).getTime();
        return dateB - dateA;
      });
    } catch (error) {
      console.error('Error fetching alerted users:', error);
      return [];
    }
  }
  
  /**
   * Approve/block vendor
   */
  async updateVendorStatus(vendorId: string, isActive: boolean): Promise<boolean> {
    return this.updateUserStatus(vendorId, isActive);
  }

  /**
   * Get all products for admin management
   */
  async getAllProductsForManagement(): Promise<any[]> {
    try {
      const products = await this.supabaseService.getProducts();
      
      // Get all orders once to avoid multiple queries
      const { data: allOrders } = await this.supabaseService.supabaseClient
        .from('orders')
        .select('items');
      
      // Get vendor info and order stats for each product
      const productsWithDetails = await Promise.all(
        products.map(async (product) => {
          // Handle both vendorId (camelCase) and vendorid (snake_case)
          const vendorId = product.vendorId || product.vendorid;
          
          let vendor = null;
          if (vendorId) {
            const { data: vendorData } = await this.supabaseService.supabaseClient
              .from('users')
              .select('firstname, lastname, displayname, email')
              .eq('id', vendorId)
              .maybeSingle();
            vendor = vendorData;
          }

          // Count orders containing this product by filtering in JavaScript
          const productIdStr = product.id?.toString();
          const ordersWithProduct = (allOrders || []).filter(order => {
            if (!order.items || !Array.isArray(order.items)) return false;
            return order.items.some((item: any) => {
              const itemProductId = item.productId?.toString();
              return itemProductId === productIdStr;
            });
          });

          const { data: reviews } = await this.supabaseService.supabaseClient
            .from('reviews')
            .select('rating, id')
            .eq('product_id', product.id);

          const avgRating = reviews && reviews.length > 0
            ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length
            : 0;

          return {
            ...product,
            vendorName: vendor ? (vendor.displayname || `${vendor.firstname || ''} ${vendor.lastname || ''}`.trim() || 'Unknown') : 'Unknown',
            vendorEmail: vendor?.email || '',
            totalSales: ordersWithProduct.length,
            avgRating: Math.round(avgRating * 10) / 10,
            reviewCount: reviews?.length || 0
          };
        })
      );

      return productsWithDetails;
    } catch (error) {
      console.error('Error fetching products for management:', error);
      return [];
    }
  }

  /**
   * Delete product
   */
  async deleteProduct(productId: number): Promise<boolean> {
    try {
      const { error } = await this.supabaseService.supabaseClient
        .from('products')
        .delete()
        .eq('id', productId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error deleting product:', error);
      return false;
    }
  }

  /**
   * Update product status
   */
  async updateProductStatus(productId: number, inStock: boolean): Promise<boolean> {
    try {
      const { error } = await this.supabaseService.supabaseClient
        .from('products')
        .update({ instock: inStock })
        .eq('id', productId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error updating product status:', error);
      return false;
    }
  }

  /**
   * Get all orders for admin management
   */
  async getAllOrdersForManagement(): Promise<any[]> {
    try {
      const { data: orders, error } = await this.supabaseService.supabaseClient
        .from('orders')
        .select(`
          *,
          customer:users!orders_user_id_fkey(id, firstname, lastname, email, phone),
          vendor:users!fk_vendor(id, firstname, lastname, email, displayname)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return orders || [];
    } catch (error) {
      console.error('Error fetching orders for management:', error);
      return [];
    }
  }

  /**
   * Get analytics data for charts
   */
  async getAnalyticsData(period: 'day' | 'week' | 'month' | 'year' = 'month') {
    try {
      const now = new Date();
      let startDate: Date;

      switch (period) {
        case 'day':
          startDate = new Date(now.setHours(0, 0, 0, 0));
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'month':
          startDate = new Date(now.setMonth(now.getMonth() - 1));
          break;
        case 'year':
          startDate = new Date(now.setFullYear(now.getFullYear() - 1));
          break;
      }

      const { data: orders } = await this.supabaseService.supabaseClient
        .from('orders')
        .select('created_at, total, payment_status, status')
        .gte('created_at', startDate.toISOString());

      const { data: users } = await this.supabaseService.supabaseClient
        .from('users')
        .select('createdat, role')
        .gte('createdat', startDate.toISOString());

      const { data: products } = await this.supabaseService.supabaseClient
        .from('products')
        .select('createdat')
        .gte('createdat', startDate.toISOString());

      return {
        orders: orders || [],
        users: users || [],
        products: products || [],
        period,
        startDate: startDate.toISOString()
      };
    } catch (error) {
      console.error('Error fetching analytics data:', error);
      return {
        orders: [],
        users: [],
        products: [],
        period,
        startDate: new Date().toISOString()
      };
    }
  }

  /**
   * Get reviews for moderation
   */
  async getAllReviewsForModeration(): Promise<any[]> {
    try {
      const { data: reviews, error } = await this.supabaseService.supabaseClient
        .from('reviews')
        .select(`
          *,
          user:users!reviews_user_id_fkey(id, firstname, lastname, email, profileimageurl),
          product:products!reviews_product_id_fkey(id, name, thumbnail)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return (reviews || []).map(review => ({
        ...review,
        userName: review.user ? `${review.user.firstname || ''} ${review.user.lastname || ''}`.trim() : 'Unknown',
        productName: review.product?.name || 'Unknown Product',
        productImage: review.product?.thumbnail || ''
      }));
    } catch (error) {
      console.error('Error fetching reviews for moderation:', error);
      return [];
    }
  }

  /**
   * Delete review
   */
  async deleteReview(reviewId: string): Promise<boolean> {
    try {
      const { error } = await this.supabaseService.supabaseClient
        .from('reviews')
        .delete()
        .eq('id', reviewId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error deleting review:', error);
      return false;
    }
  }
}

