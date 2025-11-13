import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { Address } from '../models/user.model';
// import { Address } from '../models/user.model';
import { ErrorHandlerService } from './error-handler.service';

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private supabase: SupabaseClient;
  
  // Public getter to access supabase client
  get supabaseClient(): SupabaseClient {
    return this.supabase;
  }

  //////-------------------------------------CHAT MANAGEMENT METHODS--------------------------------/////////////////

  /**
   * Get or create a conversation between two users
   */
  async getOrCreateConversation(user1Id: string, user2Id: string): Promise<any> {
    try {
      // Check if conversation exists (either direction)
      const { data: existing1, error: error1 } = await this.supabase
        .from('conversations')
        .select('*')
        .eq('user1_id', user1Id)
        .eq('user2_id', user2Id)
        .maybeSingle();

      if (existing1 && !error1) {
        return existing1;
      }

      const { data: existing2, error: error2 } = await this.supabase
        .from('conversations')
        .select('*')
        .eq('user1_id', user2Id)
        .eq('user2_id', user1Id)
        .maybeSingle();

      if (existing2 && !error2) {
        return existing2;
      }

      // Create new conversation (use provided order)
      const { data: newConversation, error: createError } = await this.supabase
        .from('conversations')
        .insert({
          user1_id: user1Id,
          user2_id: user2Id
        })
        .select()
        .single();

      if (createError) throw createError;
      return newConversation;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get or Create Conversation');
      return null;
    }
  }

  /**
   * Get all conversations for the current user
   */
  async getConversations(userId: string): Promise<any[]> {
    try {
      const { data, error } = await this.supabase
        .from('conversations')
        .select(`
          *,
          user1:users!conversations_user1_id_fkey(id, firstname, lastname, profileimageurl, role),
          user2:users!conversations_user2_id_fkey(id, firstname, lastname, profileimageurl, role)
        `)
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
        .order('updated_at', { ascending: false });

      if (error) throw error;

      // Transform data to include other user info
      return (data || []).map(conv => {
        const otherUser = conv.user1_id === userId ? conv.user2 : conv.user1;
        const otherUserRole = otherUser?.role || 'customer';
        const displayName = otherUserRole === 'admin' 
          ? 'admin' 
          : `${otherUser?.firstname || ''} ${otherUser?.lastname || ''}`.trim();
        return {
          ...conv,
          otherUser: {
            id: otherUser?.id,
            name: displayName,
            avatar: otherUser?.profileimageurl,
            role: otherUserRole
          }
        };
      });
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Conversations');
      return [];
    }
  }

  /**
   * Get messages for a conversation
   */
  async getMessages(conversationId: string, limit: number = 50): Promise<any[]> {
    try {
      const { data, error } = await this.supabase
        .from('messages')
        .select(`
          *,
          sender:users!messages_sender_id_fkey(id, firstname, lastname, profileimageurl, role)
        `)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(limit);

      if (error) throw error;

      // Transform to include sender info
      return (data || []).map(msg => ({
        ...msg,
        senderName: `${msg.sender?.firstname || ''} ${msg.sender?.lastname || ''}`.trim(),
        senderAvatar: msg.sender?.profileimageurl,
        senderRole: msg.sender?.role || 'customer'
      }));
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Messages');
      return [];
    }
  }

  async sendMessage(conversationId: string, senderId: string, content: string): Promise<any> {
    try {
      if (!content || !content.trim()) {
        throw new Error('Message content cannot be empty');
      }

      const { data, error } = await this.supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: senderId,
          content: content.trim()
        })
        .select(`
          *,
          sender:users!messages_sender_id_fkey(id, firstname, lastname, profileimageurl)
        `)
        .single();

      if (error) throw error;

      return {
        ...data,
        senderName: `${data.sender?.firstname || ''} ${data.sender?.lastname || ''}`.trim(),
        senderAvatar: data.sender?.profileimageurl
      };
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Send Message');
      throw err;
    }
  }

  /**
   * Mark messages as read
   */
  async markMessagesAsRead(conversationId: string, userId: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('messages')
        .update({ 
          is_read: true,
          read_at: new Date().toISOString()
        })
        .eq('conversation_id', conversationId)
        .neq('sender_id', userId) // Don't mark own messages as read
        .eq('is_read', false);

      if (error) throw error;
    } catch (err: any) {
      console.error('Error marking messages as read:', err);
      // Don't throw, this is not critical
    }
  }

  /**
   * Get unread message count for a user
   */
  async getUnreadCount(userId: string): Promise<number> {
    try {
      // Get conversations where user is participant
      const { data: conversations, error: convError } = await this.supabase
        .from('conversations')
        .select('id')
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`);

      if (convError) throw convError;
      if (!conversations || conversations.length === 0) return 0;

      const conversationIds = conversations.map(c => c.id);

      // Count unread messages
      const { count, error: countError } = await this.supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .in('conversation_id', conversationIds)
        .eq('is_read', false)
        .neq('sender_id', userId);

      if (countError) throw countError;
      return count || 0;
    } catch (err: any) {
      console.error('Error getting unread count:', err);
      return 0;
    }
  }

  /**
   * Subscribe to new messages in a conversation (Realtime)
   */
  subscribeToMessages(conversationId: string, callback: (message: any) => void): any {
    const channel = this.supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`
        },
        async (payload: any) => {
          // Fetch full message with sender info
          const { data: messageData } = await this.supabase
            .from('messages')
            .select(`
              *,
              sender:users!messages_sender_id_fkey(id, firstname, lastname, profileimageurl)
            `)
            .eq('id', payload.new.id)
            .single();

          if (messageData) {
            callback({
              ...messageData,
              senderName: `${messageData.sender?.firstname || ''} ${messageData.sender?.lastname || ''}`.trim(),
              senderAvatar: messageData.sender?.profileimageurl
            });
          }
        }
      )
      .subscribe();

    return channel;
  }

  /**
   * Subscribe to conversation updates (for conversation list)
   */
  subscribeToConversations(userId: string, callback: (conversation: any) => void): any {
    const channel = this.supabase
      .channel(`conversations:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversations',
          filter: `user1_id=eq.${userId}`
        },
        (payload: any) => {
          callback(payload);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversations',
          filter: `user2_id=eq.${userId}`
        },
        (payload: any) => {
          callback(payload);
        }
      )
      .subscribe();

    return channel;
  }

  /**
   * Unsubscribe from a channel
   */
  unsubscribe(channel: any): void {
    if (channel) {
      this.supabase.removeChannel(channel);
    }
  }

  //////-------------------------------------ORDER MANAGEMENT METHODS--------------------------------/////////////////

  // Get orders by user ID
  async getOrdersByUser(userId: string) {
    try {
      // Validate user ID is a valid UUID format before querying
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!userId || typeof userId !== 'string' || !uuidRegex.test(userId)) {
        console.error('Invalid user ID provided to getOrdersByUser:', userId);
        throw new Error(`Invalid user ID format: ${userId}. Expected a valid UUID.`);
      }

      // Fetch orders and vendor data in parallel for optimal performance
      const ordersPromise = this.supabase
        .from('orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      const ordersResult = await ordersPromise;
      if (ordersResult.error) throw ordersResult.error;
      
      const ordersData = ordersResult.data || [];
      if (ordersData.length === 0) return [];

      // Get unique valid vendor IDs using the same regex
      const vendorIds = [...new Set(
        ordersData
          .map((order: any) => order.vendor_id)
          .filter((id: any) => id && typeof id === 'string' && uuidRegex.test(id))
      )];

      // Fetch vendor data in parallel (if we have vendor IDs)
      let vendorsMap = new Map();
      if (vendorIds.length > 0) {
        const vendorsPromise = this.supabase
          .from('users')
          .select('id, firstname, lastname, displayname, email')
          .in('id', vendorIds);

        const vendorsResult = await vendorsPromise;
        if (vendorsResult.data) {
          vendorsResult.data.forEach((vendor: any) => {
            vendorsMap.set(vendor.id, vendor);
          });
        }
      }

      // Merge vendor data with orders
      return ordersData.map((order: any) => ({
        ...order,
        vendor: vendorsMap.get(order.vendor_id) || null
      }));
    } catch (err: any) {
      console.error('Error in getOrdersByUser:', err);
      this.errorHandler.handleError(err, 'Get User Orders');
      return [];
    }
  }

  // Get orders by vendor ID
  async getOrdersByVendor(vendorid: string) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .select(`
          *,
          customer:users!orders_user_id_fkey(id, firstname, lastname, email, phone)
        `)
        .eq('vendor_id', vendorid)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Vendor Orders');
      return [];
    }
  }

  /**
   * Get all users (for chat selection)
   */
  async getAllUsers(excludeUserId?: string): Promise<any[]> {
    try {
      let query = this.supabase
        .from('users')
        .select('id, firstname, lastname, email, phone, profileimageurl, createdat')
        .order('createdat', { ascending: false });

      if (excludeUserId) {
        query = query.neq('id', excludeUserId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []).map(user => ({
        id: user.id,
        name: `${user.firstname || ''} ${user.lastname || ''}`.trim() || user.email || 'Unknown User',
        email: user.email,
        phone: user.phone,
        avatar: user.profileimageurl,
        createdat: user.createdat
      }));
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get All Users');
      return [];
    }
  }

  // Get all vendors (users who have products)
  async getAllVendors() {
    try {
      // Get users who have products (vendors)
      const { data: vendors, error } = await this.supabase
        .from('users')
        .select('id, firstname, lastname, displayname, email, phone, location, profileimageurl, createdat');
        // .order('createdat', { ascending: false });

      if (error) throw error;
      // Get product counts for each vendor
      const vendorsWithProductCounts = await Promise.all(
        (vendors || []).map(async (vendor) => {
          const { data: products, error: productError } = await this.supabase
            .from('products')
            .select('id', { count: 'exact' })
            .eq('vendorid', vendor.id);

          if (productError) {
            console.error('Error counting products for vendor:', vendor.id, productError);
          }

          // Get vendor sales count
          const { data: orders, error: orderError } = await this.supabase
            .from('orders')
            .select('id', { count: 'exact' })
            .eq('vendor_id', vendor.id)
            .eq('status', 'delivered');

          if (orderError) {
            console.error('Error counting orders for vendor:', vendor.id, orderError);
          }

          return {
            ...vendor,
            totalProducts: products?.length || 0,
            totalSales: orders?.length || 0
          };
        })
      );

      return vendorsWithProductCounts;
    } catch (err: any) {
      console.error('Error fetching vendors:', err);
      return [];
    }
  }

  // Get order by ID
  async getOrderById(orderId: string) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();

      if (error) throw error;
      return data;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Order');
      return null;
    }
  }

  // Create new order with enhanced data structure
  async createOrder(orderData: any) {
    try {
      // Generate order number if not provided
      const order_number = orderData.orderNumber || this.generateOrderNumber();
      
      const { data, error } = await this.supabase
        .from('orders')
        .insert([{
          ...orderData,
          order_number,
          status: orderData.status || 'pending',
          payment_status: orderData.paymentStatus || 'pending',
          created_at: new Date(),
          updated_at: new Date()
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Create Order');
      throw err;
    }
  }

  // Generate unique order number
  private generateOrderNumber(): string {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const day = String(new Date().getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `ZM-${year}${month}${day}-${random}`;
  }

  // Update order status
  async updateOrderStatus(orderId: string, status: string, notes?: string) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .update({
          status,
          notes: notes || null,
          updated_at: new Date()
        })
        .eq('id', orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Update Order Status');
      throw err;
    }
  }

  // Cancel order
  async cancelOrder(orderId: string, reason: string) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .update({
          status: 'cancelled',
          notes: reason,
          updated_at: new Date()
        })
        .eq('id', orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Cancel Order');
      throw err;
    }
  }

  // Delete order (remove)
  async deleteOrder(orderId: string) {
    try {
      const { error } = await this.supabase
        .from('orders')
        .delete()
        .eq('id', orderId);

      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Delete Order');
      return false;
    }
  }

  // Add tracking number to order
  async addTrackingNumber(orderId: string, trackingNumber: string) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .update({
          tracking_number: trackingNumber,
          status: 'shipped',
          updated_at: new Date()
        })
        .eq('id', orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Add Tracking Number');
      throw err;
    }
  }

  // Update payment status
  async updatePaymentStatus(orderId: string, paymentStatus: string) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .update({
          payment_status: paymentStatus,
          updated_at: new Date()
        })
        .eq('id', orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Update Payment Status');
      throw err;
    }
  }

  // Process payment and update order status
  async processPayment(orderId: string, paymentData: any) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .update({
          payment_status: 'paid',
          payment_method: paymentData.paymentMethod,
          mobile_number: paymentData.mobileNumber,
          payment_reference: paymentData.paymentReference,
          paid_at: new Date(),
          updated_at: new Date()
        })
        .eq('id', orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Process Payment');
      throw err;
    }
  }

  async getVendorSales(vendorid: string) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .select('total')
        .eq('vendor_id', vendorid)
        .eq('payment_status', 'paid');
  
      if (error) throw error;
  
      // Calculate total sales on frontend
      const totalSales = data.reduce((sum, order) => sum + (order.total || 0), 0);
      return totalSales;
    } catch (err) {
      console.error('Error fetching vendor sales:', err);
      return 0;
    }
  }
  

  // Get payment analytics for vendors
  async getPaymentAnalytics(vendorid: string, period: string = 'month') {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .select('*')
        .eq('vendor_id', vendorid)
        .eq('payment_status', 'paid');

      if (error) throw error;

      const analytics = {
        totalRevenue: 0,
        totalOrders: data.length,
        averageOrderValue: 0,
        paymentMethods: {} as { [key: string]: number }
      };

      data.forEach(order => {
        analytics.totalRevenue += order.total || 0;
        const method = order.paymentMethod || 'unknown';
        analytics.paymentMethods[method] = (analytics.paymentMethods[method] || 0) + 1;
      });

      analytics.averageOrderValue = analytics.totalOrders > 0 ? 
        analytics.totalRevenue / analytics.totalOrders : 0;

      return analytics;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Payment Analytics');
      return null;
    }
  }

  constructor(private errorHandler: ErrorHandlerService) {
    this.supabase = createClient(
      environment.supabaseConfig.url,
      environment.supabaseConfig.anonKey
    );
  }

  //////-------------------------------------REVIEWS --------------------------------/////////////////

  // Get reviews for a product with user info and like counts
  async getReviewsByProduct(productId: string) {
    try {
      const { data, error } = await this.supabase
        .from('reviews')
        .select(`
          *,
          user:users!reviews_user_id_fkey(id, firstname, lastname, profileimageurl),
          review_likes(count)
        `)
        .eq('product_id', productId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Map like counts
      const mapped = (data || []).map((r: any) => ({
        ...r,
        likesCount: Array.isArray(r.review_likes) && r.review_likes.length > 0 && typeof r.review_likes[0].count === 'number'
          ? r.review_likes[0].count
          : 0
      }));

      return mapped;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Reviews By Product');
      return [];
    }
  }

  /**
   * Get product ratings and review counts from reviews table
   * Uses ROUND(AVG(rating)::numeric, 2) pattern for accurate ratings
   * @param productIds - Array of product IDs to get ratings for
   * @returns Promise<Map<string, {rating: number, reviewCount: number}>> - Map of productId to rating and reviewCount
   */
  async getProductRatings(productIds: string[]): Promise<Map<string, {rating: number, reviewCount: number}>> {
    try {
      if (!productIds || productIds.length === 0) {
        return new Map();
      }

      // Use Supabase RPC or aggregate query to get average ratings grouped by product_id
      // Similar to: SELECT product_id, ROUND(AVG(rating)::numeric, 2) AS average_rating, COUNT(*) AS rating_count
      // FROM reviews GROUP BY product_id
      const { data, error } = await this.supabase
        .from('reviews')
        .select('product_id, rating')
        .in('product_id', productIds);

      if (error) throw error;

      const ratingsMap = new Map<string, {rating: number, reviewCount: number}>();
      
      // Initialize all products with 0 rating and 0 count
      productIds.forEach(id => {
        ratingsMap.set(id, { rating: 0, reviewCount: 0 });
      });

      // Group reviews by product_id and calculate averages
      const reviewsByProduct = new Map<string, number[]>();
      (data || []).forEach((review: any) => {
        const productId = String(review.product_id);
        const rating = Number(review.rating) || 0;
        
        if (!reviewsByProduct.has(productId)) {
          reviewsByProduct.set(productId, []);
        }
        reviewsByProduct.get(productId)!.push(rating);
      });

      // Calculate average rating for each product using ROUND(AVG(rating)::numeric, 2) pattern
      reviewsByProduct.forEach((ratings, productId) => {
        const count = ratings.length;
        const sum = ratings.reduce((acc, r) => acc + r, 0);
        // Round to 2 decimal places like SQL: ROUND(AVG(rating)::numeric, 2)
        const average = count > 0 ? Math.round((sum / count) * 100) / 100 : 0;
        
        ratingsMap.set(productId, { rating: average, reviewCount: count });
      });

      return ratingsMap;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Product Ratings');
      return new Map();
    }
  }

  // Check if user liked a review
  async hasUserLikedReview(reviewId: string, userId: string): Promise<boolean> {
    try {
      const { count, error } = await this.supabase
        .from('review_likes')
        .select('*', { count: 'exact', head: true })
        .eq('review_id', reviewId)
        .eq('user_id', userId);
      if (error) throw error;
      return (count || 0) > 0;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Has User Liked Review');
      return false;
    }
  }

  // Like a review (idempotent)
  async likeReview(reviewId: string, userId: string): Promise<boolean> {
    try {
      const { error } = await this.supabase
        .from('review_likes')
        .insert({ review_id: reviewId, user_id: userId });
      if (error) {
        // Unique violation means already liked; treat as success
        if ((error as any)?.code === '23505') {
          return true;
        }
        throw error;
      }
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Like Review');
      return false;
    }
  }

  // Unlike a review
  async unlikeReview(reviewId: string, userId: string): Promise<boolean> {
    try {
      const { error } = await this.supabase
        .from('review_likes')
        .delete()
        .eq('review_id', reviewId)
        .eq('user_id', userId);
      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Unlike Review');
      return false;
    }
  }

  // Create or update a user's review for a product (one per user per product)
  async upsertReview(productId: string, userId: string, rating: number, comment: string): Promise<boolean> {
    try {
      // Check if a review by this user exists for this product
      const { data: existing, error: selErr } = await this.supabase
        .from('reviews')
        .select('id')
        .eq('product_id', productId)
        .eq('user_id', userId)
        .maybeSingle();

      if (selErr) throw selErr;

      if (existing?.id) {
        const { error: updErr } = await this.supabase
          .from('reviews')
          .update({ rating, comment, created_at: new Date().toISOString() })
          .eq('id', existing.id);
        if (updErr) throw updErr;
        return true;
      }

      const { error: insErr } = await this.supabase
        .from('reviews')
        .insert({ product_id: productId, user_id: userId, rating, comment });
      if (insErr) throw insErr;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Upsert Review');
      return false;
    }
  }

  //////-------------------------------------LOGIN METHOD BELOW--------------------------------/////////////////
  
  // Login existing user
  async loginUser(email: string, password: string) {
    try {
      const { data, error } = await this.supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: password.trim()
      });
      if (error) throw error;
      if (!data.user) throw new Error('User not found');
      return data.user;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Login User');
      throw new Error(err.message || 'Login failed');
    }
  }

  
  // Get currently logged-in user
  async getCurrentUser() {
    const { data: { user } } = await this.supabase.auth.getUser();
    return user;
  }


  // Logout user
  async logoutUser() {
    try {
      const { error } = await this.supabase.auth.signOut();
      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Logout User');
      return false;
    }
  }

   /** ----------------- USER CRUD ----------------- **/


  // Get user data from "users" table by user ID
  async getUserById(userId: string) {
    try {
      const { data, error } = await this.supabase
        .from('users')
        .select('*')
        .eq('id', userId);
      if (error) throw error;
      return { data, error: null };
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get User');
      return { data: null, error: err };
    }
  }

  // Get user data from "users" table by email
  async getUserByEmail(email: string) {
    try {
      const { data, error } = await this.supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase().trim())
        .maybeSingle();
      if (error) throw error;
      return { data, error: null };
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get User By Email');
      return { data: null, error: err };
    }
  }

  // Update user data
  async updateUser(userId: string, updates: any) {
    try {
      const { data, error } = await this.supabase
        .from('users')
        .update(updates)
        .eq('id', userId);
      if (error) throw error;
      return data;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Update User');
      throw err;
    }
  }

  // Update addresses for a specific user
async updateAddresses(userId: string, addresses: Address[]): Promise<boolean> {
  try {
    const { error } = await this.supabase
      .from('users')
      .update({ addresses }) // addresses stored as JSON array
      .eq('id', userId);

    if (error) throw error;
    return true;
  } catch (err: any) {
    console.error('Failed to update addresses:', err);
    return false;
  }
}
  
//////-------------------------------------CRUD METHODS FOR PRODUCTS BELOW --------------------------------/////////////////

  // Upload multiple images and return URLs
  async uploadMultipleImages(files: File[], productName: string): Promise<string[]> {
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const filePath = `products/${productName}-${Date.now()}-${i}.${file.name.split('.').pop()}`;
      const { error } = await this.supabase.storage.from('images').upload(filePath, file);
      if (error) {
        throw new Error(`Failed to upload image ${i + 1}: ${error.message}`);
      }
      const { data: urlData } = this.supabase.storage.from('images').getPublicUrl(filePath);
      urls.push(urlData.publicUrl);
    }
    return urls;
  }

  // Add product with user association
  async addProduct(product: any, userId: string) {
    const { data, error } = await this.supabase.from('products').insert([{
      ...product,
      vendorid: userId,
      createdAt: new Date(),
      updatedAt: new Date()
    }]);
    if (error) {
      console.error('Error adding product:', error);
      return null;
    }
    return data;
  }
  
  // Get products only for current user
  async getUserProducts(userid: string) {
    const { data, error } = await this.supabase
      .from('products')
      .select('*')
      .eq('vendorid', userid);
      // .eq('vendorid', /*userid*/'aa036cba-5369-4bb3-9d3e-75ac24def60c');
    if (error) {
      console.error('Error fetching products:', error);
      return [];
    }
    return data;
  }


  // SupabaseService
async deleteProduct(productId: string, images: string[]): Promise<boolean> {
  try {
    // Delete product from 'products' table
    const { error: tableError } = await this.supabase
      .from('products')
      .delete()
      .eq('id', productId);

    if (tableError) throw tableError;

    // Delete associated images from storage
    const paths = images.map(url => url.split('/').slice(-2).join('/'));
    const { error: storageError } = await this.supabase
      .storage
      .from('images')
      .remove(paths);

    if (storageError) throw storageError;

    return true;
  } catch (error) {
    console.error('Error deleting product:', error);
    return false;
  }
}

  

  // Update product
  async updateProduct(productId: string, updatedData: any) {
    const { data, error } = await this.supabase.from('products')
      .update({ ...updatedData, updatedAt: new Date() })
      .eq('id', productId);
    if (error) {
      console.error('Error updating product:', error);
      return null;
    }
    return data;
  }

  ///....................registering new user into supabase below...............................

  async registerUser(email: string, password: string, fullName: string) {
    if (!email || !password) {
      throw new Error('Email and password must be provided.');
    }
  
    const { data, error } = await this.supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName }
      }
    });
  
    if (error) {
      console.error('Supabase Auth signUp error:', error);
      throw new Error(error.message);
    }
  
    if (!data.user || !data.user.id) {
      throw new Error('User creation failed: no user returned.');
    }
  
    return data.user; // returns user.id (UUID)
  }
  
    // Upload profile image to bucket "images/profiles"
async uploadProfileImage(file: File | null | undefined, userId: string | null | undefined): Promise<string | null> {
  try {
    //1. Check if file and userId are valid
    if (!file) {
      console.error('Error: No file provided for upload.');
      return null;
    }

    if (!userId) {
      console.error('Error: No userId provided, cannot upload file.');
      return null;
    }

    //2. Validate that file has a name before using split()
    const fileExt = file.name?.split('.').pop();
    if (!fileExt) {
      console.error('Error: File does not have a valid extension.');
      return null;
    }

    //3. Create file path in bucket
    const filePath = `profiles/${userId}/profile.${fileExt}`;

    //4. Upload to Supabase storage bucket "images"
    const { error: uploadError } = await this.supabase.storage
      .from('images') // bucket name
      .upload(filePath, file, {
        upsert: true,
        cacheControl: '3600',
        contentType: file.type || 'image/*'
      });

    if (uploadError) {
      console.error('Error uploading profile image:', uploadError);
      return null;
    }

    // 5. Get public URL of uploaded file
    const { data } = this.supabase.storage
      .from('images')
      .getPublicUrl(filePath);

    return data?.publicUrl || null;

  } catch (err) {
    console.error('Unexpected error while uploading profile image:', err);
    return null;
  }
}


    // Upload profile image to bucket "images/profiles"
    async uploadProfileImageErrors(file: File, userId: string): Promise<string> {
      const fileExt = file.name.split('.').pop();
      const filePath = `profiles/${userId}/profile.${fileExt}`;
  
      const { error } = await this.supabase.storage
        .from('images') // my bucket name
        .upload(filePath, file, {
          upsert: true,
          cacheControl: '3600',
          contentType: file.type
        });
  
      if (error) throw error;
  
      const { data } = this.supabase.storage
        .from('images')
        .getPublicUrl(filePath);
  
      return data.publicUrl;
    }
  
    // Insert user data into "users" table in Supabase
    async saveUserToDatabase(user: any) {
      const { error } = await this.supabase
        .from('users')
        .insert(user);
  
      if (error) throw error;
      return true;
    }

  /////////////////////////////////////////FOR CARTCHEKOUT ONLY TEST BELOW//////////////////////////////////////////////////////////


  // Upload Image to Storage
  async uploadProductImage(file: File, productName: string) {
    const filePath = `products/${productName}-${Date.now()}`;
    const { data, error } = await this.supabase.storage
      .from('images')
      .upload(filePath, file);

    if (error) {
      console.error('Upload failed:', error);
      return null;
    }

    const { data: urlData } = this.supabase.storage
      .from('images')
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  }

  async getProductAndVendorDetailsById(id: any) {
    try {
      const { data, error } = await this.supabase
        .from('products')
        .select(`
          *,
          vendor:users!vendorid(id, firstname, lastname, email, phone)
        `)
        .eq('id', id)  // filter by specific product id
        .single();      // returns a single object instead of an array
  
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error('Error fetching product with vendor info:', err);
      return null;
    }
  }
  
  

  // Fetch all products
  async getProducts() {
    const { data, error } = await this.supabase
      .from('products')
      .select('*');

      console.log('Got Product information successfully:');

    if (error) {
      console.error('Fetch error:', error);
      return data || [];
    }
    return data;
  }

  // Fetch products with joined vendor info, optionally filtered by category
  async getProductsWithVendors(filters?: { category?: string }) {
    try {
      let query = this.supabase
        .from('products')
        .select(`
          *,
          vendor:users!vendorid(id, firstname, lastname, email)
        `);

      if (filters?.category) {
        query = query.eq('category', filters.category);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    } catch (err: any) {
      console.error('Error fetching products with vendors:', err);
      return [];
    }
  }

  // Fetch single product by ID
  async getProductById(id: string) {
    const { data, error } = await this.supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error fetching product by ID:', error);
      return null;
    }

    console.log('Product details fetched successfully:', data);
    return data;
  }

  /**
   * Submit a product report to user_reports table
   * @param reportedUserId - The ID of the vendor/user who owns the product (the one being reported)
   * @param reason - The reason for the report (should include product info)
   * @param type - The type of report: 'warning' or 'report' (defaults to 'report')
   * @returns Promise<boolean> - true if successful, false otherwise
   */
  async submitProductReport(reportedUserId: string, reason: string, type: 'warning' | 'report' = 'report'): Promise<boolean> {
    try {
      const { error } = await this.supabase
        .from('user_reports')
        .insert({
          user_id: reportedUserId,
          type: type,
          reason: reason,
          resolved: false
        });

      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Submit Product Report');
      return false;
    }
  }

  /**
   * Submit feedback/suggestion to feedback table
   * @param userId - The ID of the user submitting the feedback
   * @param category - The category: 'suggestion', 'bug', 'complaint', or 'other'
   * @param message - The feedback message
   * @returns Promise<boolean> - true if successful, false otherwise
   */
  async submitFeedback(userId: string, category: 'suggestion' | 'bug' | 'complaint' | 'other', message: string): Promise<boolean> {
    try {
      const { error } = await this.supabase
        .from('feedback')
        .insert({
          user_id: userId,
          category: category,
          message: message,
          resolved: false
        });

      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Submit Feedback');
      return false;
    }
  }

  //////-------------------------------------COMMUNITY CHAT METHODS--------------------------------/////////////////

  /**
   * Get all community chat messages with replies
   * @param limit - Maximum number of messages to fetch
   * @returns Promise with array of messages including replies
   */
  async getCommunityMessages(limit: number = 100): Promise<any[]> {
    try {
      // First, get all top-level messages (parent_id is null)
      const { data: messages, error: messagesError } = await this.supabase
        .from('community_messages')
        .select('*')
        .is('parent_id', null)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (messagesError) throw messagesError;

      // For each message, get its replies
      const messagesWithReplies = await Promise.all(
        (messages || []).map(async (message: any) => {
          const { data: replies, error: repliesError } = await this.supabase
            .from('community_messages')
            .select('*')
            .eq('parent_id', message.id)
            .order('created_at', { ascending: true });

          if (!repliesError && replies) {
            return {
              ...message,
              senderName: message.username || 'Anonymous',
              senderAvatar: message.avatar_url,
              content: message.message,
              replies: replies.map((reply: any) => ({
                ...reply,
                senderName: reply.username || 'Anonymous',
                senderAvatar: reply.avatar_url,
                content: reply.message
              }))
            };
          }

          return {
            ...message,
            senderName: message.username || 'Anonymous',
            senderAvatar: message.avatar_url,
            content: message.message,
            replies: []
          };
        })
      );

      return messagesWithReplies;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Community Messages');
      return [];
    }
  }

  /**
   * Post a new community message
   * @param userId - The ID of the user posting the message
   * @param messageText - The message content
   * @param username - The username of the sender
   * @param avatarUrl - Optional avatar URL of the sender
   * @param parentId - Optional parent message ID for replies
   * @returns Promise with the created message
   */
  async postCommunityMessage(userId: string, messageText: string, username: string, avatarUrl?: string, parentId?: number | string): Promise<any> {
    try {
      if (!messageText || !messageText.trim()) {
        throw new Error('Message content cannot be empty');
      }

      if (!username || !username.trim()) {
        throw new Error('Username is required');
      }

      const insertData: any = {
        user_id: userId,
        username: username.trim(),
        message: messageText.trim()
      };

      if (avatarUrl) {
        insertData.avatar_url = avatarUrl;
      }

      if (parentId) {
        insertData.parent_id = typeof parentId === 'string' ? parseInt(parentId, 10) : parentId;
      }

      const { data, error } = await this.supabase
        .from('community_messages')
        .insert(insertData)
        .select('*')
        .single();

      if (error) throw error;

      return {
        ...data,
        senderName: data.username || 'Anonymous',
        senderAvatar: data.avatar_url,
        content: data.message,
        replies: []
      };
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Post Community Message');
      throw err;
    }
  }

  /**
   * Subscribe to new community messages (Realtime)
   */
  subscribeToCommunityMessages(callback: (message: any) => void): any {
    const channel = this.supabase
      .channel('community_messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'community_messages'
        },
        async (payload: any) => {
          // Fetch full message
          const { data: messageData } = await this.supabase
            .from('community_messages')
            .select('*')
            .eq('id', payload.new.id)
            .single();

          if (messageData) {
            callback({
              ...messageData,
              senderName: messageData.username || 'Anonymous',
              senderAvatar: messageData.avatar_url,
              content: messageData.message,
              replies: []
            });
          }
        }
      )
      .subscribe();

    return channel;
  }

  // /**old code below/////////////////////////////////////////////////////////////////////////////////////// */
  
  async uploadImage(file: File, bucket: string = 'images', folder: string = 'profiles'): Promise<string> {
    try {
      // Generate unique filename
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
      const filePath = `${folder}/${fileName}`;


      // Upload file to Supabase Storage
      const { data, error } = await this.supabase.storage
        .from(bucket)
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) {
        throw new Error(`Upload failed: ${error.message}`);
      }

      // Get public URL
      const { data: urlData } = this.supabase.storage
        .from(bucket)
        .getPublicUrl(filePath);

      if (!urlData?.publicUrl) {
        throw new Error('Failed to get public URL');
      }

      console.log('Image uploaded successfully:', urlData.publicUrl);
      return urlData.publicUrl;
    } catch (error: any) {
      this.errorHandler.handleError(error, 'Image Upload');
      throw new Error(`Failed to upload image: ${error.message}`);
    }
  }

  //////-------------------------------------FAVORITES METHODS--------------------------------/////////////////

  /**
   * Add a product to user's favorites
   * @param userId - The ID of the user (must be a valid UUID)
   * @param productId - The ID of the product to favorite
   * @returns Promise<boolean> - true if successful, false otherwise
   */
  async addToFavorites(userId: string, productId: string): Promise<boolean> {
    try {
      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(userId)) {
        console.error('Invalid user ID format (must be UUID):', userId);
        return false;
      }

      // Check if already favorited
      const { data: existing, error: checkError } = await this.supabase
        .from('user_favorites')
        .select('id')
        .eq('user_id', userId)
        .eq('product_id', productId)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existing) {
        // Already favorited
        return true;
      }

      // Add to favorites
      const { error } = await this.supabase
        .from('user_favorites')
        .insert({
          user_id: userId,
          product_id: productId,
          created_at: new Date().toISOString()
        });

      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Add to Favorites');
      return false;
    }
  }

  /**
   * Remove a product from user's favorites
   * @param userId - The ID of the user (must be a valid UUID)
   * @param productId - The ID of the product to unfavorite
   * @returns Promise<boolean> - true if successful, false otherwise
   */
  async removeFromFavorites(userId: string, productId: string): Promise<boolean> {
    try {
      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(userId)) {
        console.error('Invalid user ID format (must be UUID):', userId);
        return false;
      }

      const { error } = await this.supabase
        .from('user_favorites')
        .delete()
        .eq('user_id', userId)
        .eq('product_id', productId);

      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Remove from Favorites');
      return false;
    }
  }

  /**
   * Check if a product is in user's favorites
   * @param userId - The ID of the user (must be a valid UUID)
   * @param productId - The ID of the product to check
   * @returns Promise<boolean> - true if favorited, false otherwise
   */
  async isFavorite(userId: string, productId: string): Promise<boolean> {
    try {
      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(userId)) {
        console.error('Invalid user ID format (must be UUID):', userId);
        return false;
      }

      const { count, error } = await this.supabase
        .from('user_favorites')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('product_id', productId);

      if (error) throw error;
      return (count || 0) > 0;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Check Favorite');
      return false;
    }
  }

  /**
   * Get all favorite product IDs for a user
   * @param userId - The ID of the user (must be a valid UUID)
   * @returns Promise<string[]> - Array of favorite product IDs
   */
  async getFavoriteProductIds(userId: string): Promise<string[]> {
    try {
      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(userId)) {
        console.error('Invalid user ID format (must be UUID):', userId);
        return [];
      }

      const { data, error } = await this.supabase
        .from('user_favorites')
        .select('product_id')
        .eq('user_id', userId);

      if (error) throw error;
      // Ensure product IDs are strings for consistent matching
      return (data || []).map(item => String(item.product_id));
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Favorites');
      return [];
    }
  }

  /**
   * Toggle favorite status (add if not favorite, remove if favorite)
   * @param userId - The ID of the user (must be a valid UUID)
   * @param productId - The ID of the product to toggle
   * @returns Promise<boolean> - true if now favorited, false if removed
   */
  async toggleFavorite(userId: string, productId: string): Promise<boolean> {
    try {
      const isFav = await this.isFavorite(userId, productId);
      if (isFav) {
        await this.removeFromFavorites(userId, productId);
        return false;
      } else {
        await this.addToFavorites(userId, productId);
        return true;
      }
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Toggle Favorite');
      throw err;
    }
  }

  //////-------------------------------------NOTIFICATIONS METHODS--------------------------------/////////////////

  /**
   * Get all notifications for a user
   * @param userId - The ID of the user
   * @param limit - Maximum number of notifications to fetch (default: 50)
   * @returns Promise with array of notifications
   */
  async getNotifications(userId: string, limit: number = 50): Promise<any[]> {
    try {
      const { data, error } = await this.supabase
        .from('notifications')
        .select(`
          *,
          vendor:users!notifications_vendor_id_fkey(id, firstname, lastname, profileimageurl)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      // Transform to include vendor info
      return (data || []).map(notif => ({
        ...notif,
        vendorName: notif.vendor
          ? `${notif.vendor.firstname || ''} ${notif.vendor.lastname || ''}`.trim() || 'Vendor'
          : 'Vendor',
        vendorAvatar: notif.vendor?.profileimageurl
      }));
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Notifications');
      return [];
    }
  }

  /**
   * Get unread notifications count for a user
   * @param userId - The ID of the user
   * @returns Promise with count of unread notifications
   */
  async getUnreadNotificationsCount(userId: string): Promise<number> {
    try {
      const { count, error } = await this.supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_read', false);

      if (error) throw error;
      return count || 0;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Get Unread Notifications Count');
      return 0;
    }
  }

  /**
   * Mark a notification as read
   * @param notificationId - The ID of the notification
   * @param userId - The ID of the user (for security)
   * @returns Promise<boolean> - true if successful
   */
  async markNotificationAsRead(notificationId: string, userId: string): Promise<boolean> {
    try {
      const { error } = await this.supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId)
        .eq('user_id', userId); // Ensure user can only mark their own notifications as read

      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Mark Notification As Read');
      return false;
    }
  }

  /**
   * Mark all notifications as read for a user
   * @param userId - The ID of the user
   * @returns Promise<boolean> - true if successful
   */
  async markAllNotificationsAsRead(userId: string): Promise<boolean> {
    try {
      const { error } = await this.supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);

      if (error) throw error;
      return true;
    } catch (err: any) {
      this.errorHandler.handleError(err, 'Mark All Notifications As Read');
      return false;
    }
  }

  /**
   * Subscribe to new notifications for a user (Realtime)
   * @param userId - The ID of the user
   * @param callback - Callback function to handle new notifications
   * @returns Channel subscription object
   */
  subscribeToNotifications(userId: string, callback: (notification: any) => void): any {
    const channel = this.supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        async (payload: any) => {
          // Fetch full notification with vendor info
          const { data: notifData } = await this.supabase
            .from('notifications')
            .select(`
              *,
              vendor:users!notifications_vendor_id_fkey(id, firstname, lastname, profileimageurl)
            `)
            .eq('id', payload.new.id)
            .single();

          if (notifData) {
            callback({
              ...notifData,
              vendorName: notifData.vendor
                ? `${notifData.vendor.firstname || ''} ${notifData.vendor.lastname || ''}`.trim() || 'Vendor'
                : 'Vendor',
              vendorAvatar: notifData.vendor?.profileimageurl
            });
          }
        }
      )
      .subscribe();

    return channel;
  }
}
