import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController } from '@ionic/angular';
import { NotificationService, Notification } from '../../services/notification.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-notifications',
  templateUrl: './notifications.page.html',
  styleUrls: ['./notifications.page.scss'],
  standalone: false
})
export class NotificationsPage implements OnInit, OnDestroy {
  notifications: Notification[] = [];
  filteredNotifications: Notification[] = [];
  selectedFilter = 'all';
  isLoading = true;
  currentUserId = '';
  unreadCount = 0;
  private subscriptions: Subscription[] = [];

  filterOptions = [
    { value: 'all', label: 'All', icon: 'notifications-outline' },
    { value: 'unread', label: 'Unread', icon: 'mail-unread-outline' }
  ];

  constructor(
    private notificationService: NotificationService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController
  ) {}

  async ngOnInit() {
    try {
      await this.loadCurrentUser();
      if (this.currentUserId) {
        await this.loadNotifications();
        this.subscribeToNotifications();
        this.subscribeToUnreadCount();
      } else {
        const toast = await this.toastController.create({
          message: 'Please log in to view notifications',
          duration: 2000,
          color: 'warning'
        });
        await toast.present();
        this.isLoading = false;
      }
    } catch (error: any) {
      console.error('Error initializing notifications page:', error);
      this.isLoading = false;
    }
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.notificationService.unsubscribe();
  }

  private async loadCurrentUser() {
    try {
      const userData = localStorage.getItem('zellamart_user');
      if (userData) {
        const user = JSON.parse(userData);
        this.currentUserId = user?.uid || user?.id || '';
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  }

  async loadNotifications() {
    if (!this.currentUserId) {
      this.isLoading = false;
      return;
    }

    this.isLoading = true;
    let loader: HTMLIonLoadingElement | null = null;

    try {
      loader = await this.loadingController.create({
        message: 'Loading notifications...',
        duration: 5000
      });
      await loader.present();

      await this.notificationService.loadNotifications(this.currentUserId);
      
      // Subscribe to notifications updates
      this.subscriptions.push(
        this.notificationService.notifications$.subscribe(notifications => {
          this.notifications = notifications;
          this.filterNotifications();
        })
      );

      await this.notificationService.loadUnreadCount(this.currentUserId);
    } catch (error: any) {
      console.error('Error loading notifications:', error);
      const toast = await this.toastController.create({
        message: 'Failed to load notifications. Please try again.',
        duration: 3000,
        color: 'danger'
      });
      await toast.present();
      this.notifications = [];
      this.filteredNotifications = [];
    } finally {
      this.isLoading = false;
      if (loader) {
        try {
          await loader.dismiss();
        } catch (dismissError) {
          console.error('Error dismissing loader:', dismissError);
        }
      }
    }
  }

  subscribeToNotifications() {
    if (!this.currentUserId) return;
    this.notificationService.subscribeToNotifications(this.currentUserId);
  }

  subscribeToUnreadCount() {
    this.subscriptions.push(
      this.notificationService.getUnreadCount().subscribe(count => {
        this.unreadCount = count;
      })
    );
  }

  filterNotifications() {
    let filtered = [...this.notifications];

    // Apply filter
    if (this.selectedFilter === 'unread') {
      filtered = filtered.filter(notif => !notif.is_read);
    }

    // Sort by created_at (most recent first)
    filtered.sort((a, b) => {
      const aTime = new Date(a.created_at).getTime();
      const bTime = new Date(b.created_at).getTime();
      return bTime - aTime;
    });

    this.filteredNotifications = filtered;
  }

  onFilterChange(event: any) {
    this.selectedFilter = event.detail.value;
    this.filterNotifications();
  }

  async markAsRead(notification: Notification) {
    if (!this.currentUserId) return;

    try {
      const success = await this.notificationService.markAsRead(notification.id, this.currentUserId);
      if (success) {
        this.filterNotifications();
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

  async markAllAsRead() {
    if (!this.currentUserId) return;

    const loader = await this.loadingController.create({
      message: 'Marking all as read...'
    });
    await loader.present();

    try {
      const success = await this.notificationService.markAllAsRead(this.currentUserId);
      if (success) {
        const toast = await this.toastController.create({
          message: 'All notifications marked as read',
          duration: 2000,
          color: 'success'
        });
        await toast.present();
        this.filterNotifications();
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
      const toast = await this.toastController.create({
        message: 'Failed to mark all as read',
        duration: 2000,
        color: 'danger'
      });
      await toast.present();
    } finally {
      await loader.dismiss();
    }
  }

  async handleNotificationClick(notification: Notification) {
    // Mark as read when clicked
    if (!notification.is_read) {
      await this.markAsRead(notification);
    }

    // Navigate to order details if order_id exists
    if (notification.order_id != null) {
      this.router.navigate(['/orders-for-buyer'], {
        queryParams: { orderId: notification.order_id }
      });
    }
  }

  formatNotificationTime(dateString: string): string {
    if (!dateString) return '';

    try {
      const date = new Date(dateString);
      
      if (isNaN(date.getTime())) {
        return '';
      }

      const now = new Date();
      const diff = now.getTime() - date.getTime();
      
      if (diff < 0) {
        return 'Just now';
      }

      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);

      if (minutes < 1) {
        return 'Just now';
      } else if (minutes < 60) {
        return `${minutes}m ago`;
      } else if (hours < 24) {
        return `${hours}h ago`;
      } else if (days < 7) {
        return `${days}d ago`;
      } else {
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
    } catch (error) {
      console.error('Error formatting notification time:', error);
      return '';
    }
  }

  async refreshNotifications(event: any) {
    try {
      await this.notificationService.loadNotifications(this.currentUserId);
      await this.notificationService.loadUnreadCount(this.currentUserId);
    } catch (error) {
      console.error('Error refreshing notifications:', error);
    } finally {
      if (event?.target) {
        event.target.complete();
      }
    }
  }
}

