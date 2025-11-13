import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { SupabaseService } from './supabase.service';

export interface Notification {
  id: string;
  user_id: string;
  vendor_id: string;
  title: string;
  message: string;
  order_id: number | null;
  is_read: boolean;
  created_at: string;
  vendorName?: string;
  vendorAvatar?: string;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private notificationsSubject = new BehaviorSubject<Notification[]>([]);
  private unreadCountSubject = new BehaviorSubject<number>(0);
  private newNotificationSubject = new Subject<Notification>();
  private notificationsChannel: any = null;

  notifications$ = this.notificationsSubject.asObservable();
  unreadCount$ = this.unreadCountSubject.asObservable();
  newNotification$ = this.newNotificationSubject.asObservable();

  constructor(private supabaseService: SupabaseService) {}

  /**
   * Load notifications for a user
   */
  async loadNotifications(userId: string): Promise<void> {
    try {
      const notifications = await this.supabaseService.getNotifications(userId);
      this.notificationsSubject.next(notifications);
      this.updateUnreadCount(notifications);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  }

  /**
   * Get unread count for a user
   */
  async loadUnreadCount(userId: string): Promise<void> {
    try {
      const count = await this.supabaseService.getUnreadNotificationsCount(userId);
      this.unreadCountSubject.next(count);
    } catch (error) {
      console.error('Error loading unread count:', error);
    }
  }

  /**
   * Mark a notification as read
   */
  async markAsRead(notificationId: string, userId: string): Promise<boolean> {
    try {
      const success = await this.supabaseService.markNotificationAsRead(notificationId, userId);
      if (success) {
        // Update local state
        const notifications = this.notificationsSubject.value.map(notif =>
          notif.id === notificationId ? { ...notif, is_read: true } : notif
        );
        this.notificationsSubject.next(notifications);
        this.updateUnreadCount(notifications);
      }
      return success;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      return false;
    }
  }

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(userId: string): Promise<boolean> {
    try {
      const success = await this.supabaseService.markAllNotificationsAsRead(userId);
      if (success) {
        // Update local state
        const notifications = this.notificationsSubject.value.map(notif => ({
          ...notif,
          is_read: true
        }));
        this.notificationsSubject.next(notifications);
        this.unreadCountSubject.next(0);
      }
      return success;
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      return false;
    }
  }

  /**
   * Subscribe to real-time notifications
   */
  subscribeToNotifications(userId: string): void {
    if (!userId) return;

    // Unsubscribe from existing channel if any
    this.unsubscribe();

    try {
      this.notificationsChannel = this.supabaseService.subscribeToNotifications(
        userId,
        (newNotification: Notification) => {
          // Add new notification to the beginning of the list
          const currentNotifications = this.notificationsSubject.value;
          // Check if notification already exists (avoid duplicates)
          if (!currentNotifications.find(n => n.id === newNotification.id)) {
            this.notificationsSubject.next([newNotification, ...currentNotifications]);
            this.updateUnreadCount([newNotification, ...currentNotifications]);
            // Emit new notification for popup display
            this.newNotificationSubject.next(newNotification);
          }
        }
      );
    } catch (error) {
      console.error('Error subscribing to notifications:', error);
    }
  }

  /**
   * Unsubscribe from notifications
   */
  unsubscribe(): void {
    if (this.notificationsChannel) {
      this.supabaseService.unsubscribe(this.notificationsChannel);
      this.notificationsChannel = null;
    }
  }

  /**
   * Get current notifications
   */
  getNotifications(): Notification[] {
    return this.notificationsSubject.value;
  }

  /**
   * Get current unread count
   */
  getUnreadCount(): Observable<number> {
    return this.unreadCount$;
  }

  /**
   * Update unread count from notifications array
   */
  private updateUnreadCount(notifications: Notification[]): void {
    const unreadCount = notifications.filter(n => !n.is_read).length;
    this.unreadCountSubject.next(unreadCount);
  }
}

