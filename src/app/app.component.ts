import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { LoadingController, MenuController, ToastController } from '@ionic/angular';
import { AuthService } from './services/auth.service';
import { SupabaseService } from './services/supabase.service';
import { CartService } from './services/cart.service';
import { OrderService } from './services/order.service';
import { MessageService } from './services/message.service';
import { NotificationService, Notification } from './services/notification.service';
import { User } from './models/user.model';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnInit, OnDestroy {
  user: User | null = null;
  cartCount = 0;
  // ordersCount = 0;
  customerOrdersCount = 0;
  sellerOrdersCount = 0;
  salesCount = 0;
  messagesCount = 0;
  notificationsCount = 0;
  private subscriptions: Subscription[] = [];
  private localStorageCheckInterval?: any;

  constructor(
    private router: Router,
    private loadingCtrl: LoadingController,
    private menuController: MenuController,
    private toastController: ToastController,
    private authService: AuthService,
    private supabaseService: SupabaseService,
    private cartService: CartService,
    private orderService: OrderService,
    private messageService: MessageService,
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    // Load user data immediately and synchronously first
    this.loadUserDataImmediate();
    
    // Subscribe to auth service changes to update user immediately when login/logout happens
    this.subscriptions.push(
      this.authService.getCurrentUser().subscribe(user => {
        if (user) {
          this.user = {
            ...user,
            avatar: user.profileimageurl || user.profileImageUrl || user.avatar || 'https://i.pravatar.cc/150?img=12',
            displayName: user.displayName || user.full_name || 
              (user.firstname && user.lastname ? `${user.firstname} ${user.lastname}`.trim() : 
              (user.firstName && user.lastName ? `${user.firstName} ${user.lastName}`.trim() : 
              user.email || 'User')),
            isEmailVerified: user.isemailverified || user.isEmailVerified || false,
            role: user.role || 'customer'
          } as User;
        } else {
          this.user = null;
        }
        this.cdr.detectChanges();
      })
    );

    // Also listen to localStorage changes (for when login happens from other pages)
    this.setupLocalStorageListener();

    // On app start, redirect user based on role
    try {
      const userJson = localStorage.getItem('zellamart_user');
      if (userJson) {
        const user = JSON.parse(userJson);

        if (user.role === 'admin') {
          this.router.navigate(['/admin/admin-dashboard']);
        } else {
          this.router.navigate(['/dashboard']);
        }
      }
    } catch (err) {
      // ignore storage or parsing errors
      console.error('Error accessing user session:', err);
    }

    // Load async data
    this.loadUserDataAsync();
    this.loadCartCount();
    this.loadCustomerOrdersCount();
    this.loadSellerOrdersCount();
    this.loadMessagesCount();
    this.loadNotificationsCount();
    
    // Close menu when navigation completes
    this.subscriptions.push(
      this.router.events
        .pipe(filter(event => event instanceof NavigationEnd))
        .subscribe(() => {
          this.closeMenu();
        })
    );

    // Refresh user data when menu opens to ensure latest data is shown
    this.menuController.get('first').then(menu => {
      if (menu) {
        menu.addEventListener('ionWillOpen', () => {
          this.loadUserDataImmediate();
          this.loadUserDataAsync();
        });
      }
    });
  }
  
  async closeMenu() {
    await this.menuController.close('first');
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.notificationService.unsubscribe();
    // Clear localStorage polling interval
    if (this.localStorageCheckInterval) {
      clearInterval(this.localStorageCheckInterval);
    }
  }

  /**
   * Load user data immediately and synchronously from localStorage
   * This ensures the menu shows the correct user data right away
   */
  loadUserDataImmediate() {
    try {
      const storedUser = localStorage.getItem('zellamart_user');
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        
        // Map user fields to handle both snake_case and camelCase
        this.user = {
          ...parsedUser,
          avatar: parsedUser.profileimageurl || parsedUser.profileImageUrl || parsedUser.avatar || 'https://i.pravatar.cc/150?img=12',
          displayName: parsedUser.displayName || parsedUser.full_name || 
            (parsedUser.firstname && parsedUser.lastname ? `${parsedUser.firstname} ${parsedUser.lastname}`.trim() : 
            (parsedUser.firstName && parsedUser.lastName ? `${parsedUser.firstName} ${parsedUser.lastName}`.trim() : 
            parsedUser.email || 'User')),
          isEmailVerified: parsedUser.isemailverified || parsedUser.isEmailVerified || false,
          role: parsedUser.role || 'customer'
        } as User;
      } else {
        this.user = null;
      }
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error loading user data immediately:', error);
      this.user = null;
      this.cdr.detectChanges();
    }
  }

  /**
   * Load user data asynchronously from Supabase to get latest data
   * This runs after immediate load to update with fresh data
   */
  async loadUserDataAsync() {
    try {
      const storedUser = localStorage.getItem('zellamart_user');
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        
        // If we have a user ID, try to fetch latest data from Supabase
        if (parsedUser.uid || parsedUser.id) {
          const userId = parsedUser.uid || parsedUser.id;
          try {
            const { data: userData, error } = await this.supabaseService.getUserById(userId);
            if (!error && userData && userData.length > 0) {
              const rawUser = userData[0];
              
              // Update user with latest Supabase data
              this.user = {
                ...this.user,
                ...rawUser,
                avatar: rawUser.profileimageurl || rawUser.profileImageUrl || (this.user?.avatar) || 'https://i.pravatar.cc/150?img=12',
                displayName: rawUser.full_name || 
                  (rawUser.firstname && rawUser.lastname ? `${rawUser.firstname} ${rawUser.lastname}`.trim() : 
                  (rawUser.firstName && rawUser.lastName ? `${rawUser.firstName} ${rawUser.lastName}`.trim() : 
                  rawUser.email || (this.user?.displayName) || 'User')),
                email: rawUser.email || (this.user?.email) || '',
                isEmailVerified: rawUser.isemailverified || rawUser.isEmailVerified || (this.user?.isEmailVerified) || false,
                role: rawUser.role || (this.user?.role) || 'customer'
              } as User;
              this.cdr.detectChanges();
            }
          } catch (error) {
            console.warn('Could not fetch user from Supabase, using localStorage data:', error);
          }
        }
      }
    } catch (error) {
      console.error('Error loading user data asynchronously:', error);
    }
  }

  /**
   * Setup listener for localStorage changes to detect login/logout from other tabs/pages
   */
  setupLocalStorageListener() {
    // Listen to storage events (for cross-tab synchronization)
    window.addEventListener('storage', (e) => {
      if (e.key === 'zellamart_user') {
        if (e.newValue) {
          // User logged in
          this.loadUserDataImmediate();
          this.loadUserDataAsync();
        } else {
          // User logged out
          this.user = null;
          this.cdr.detectChanges();
        }
      }
    });

    // Also poll localStorage periodically to catch changes from same tab
    // (since storage event only fires for other tabs)
    // This is needed because login might happen on a different page/component
    this.localStorageCheckInterval = setInterval(() => {
      const storedUser = localStorage.getItem('zellamart_user');
      if (storedUser && !this.user) {
        // User logged in
        this.loadUserDataImmediate();
        this.loadUserDataAsync();
      } else if (!storedUser && this.user) {
        // User logged out
        this.user = null;
        this.cdr.detectChanges();
      } else if (storedUser && this.user) {
        // Check if user data changed (e.g., role change)
        try {
          const parsedUser = JSON.parse(storedUser);
          const currentRole = this.user.role || 'customer';
          const storedRole = parsedUser.role || 'customer';
          if (currentRole !== storedRole) {
            // Role changed, reload user data
            this.loadUserDataImmediate();
            this.loadUserDataAsync();
          }
        } catch (e) {
          // Ignore parsing errors
        }
      }
    }, 1000); // Check every 1 second (less aggressive)
  }

  loadCartCount() {
    this.subscriptions.push(
      this.cartService.getCartCount().subscribe(count => {
        this.cartCount = count;
      })
    );
  }

  loadCustomerOrdersCount() {
          // Get user ID from localStorage
          const storedUser = localStorage.getItem('zellamart_user');
          if (!storedUser) {
            throw new Error('User not logged in');
          }
    
          const parsedUser = JSON.parse(storedUser);
          // Try both uid and id fields, and validate it's a UUID format
          const extractedUserId = parsedUser.uid || parsedUser.id;
          
    this.orderService.getOrdersByUser(extractedUserId).then(orders => {
      this.customerOrdersCount = orders.length;
    });
  }

  loadSellerOrdersCount() {
              // Get user ID from localStorage
              const storedUser = localStorage.getItem('zellamart_user');
              if (!storedUser) {
                throw new Error('User not logged in');
              }
        
              const parsedUser = JSON.parse(storedUser);
              // Try both uid and id fields, and validate it's a UUID format
              const extractedUserId = parsedUser.uid || parsedUser.id;
              
    this.orderService.getOrdersByVendor(extractedUserId).then(orders => {
      this.sellerOrdersCount = orders.length;
    });
  }

  loadMessagesCount() {
    this.subscriptions.push(
      this.messageService.getUnreadCount().subscribe(count => {
        this.messagesCount = count;
      })
    );
  }

  loadNotificationsCount() {
    try {
      // Get user ID from localStorage
      const storedUser = localStorage.getItem('zellamart_user');
      if (!storedUser) {
        return;
      }

      const parsedUser = JSON.parse(storedUser);
      const userId = parsedUser.uid || parsedUser.id;

      if (userId) {
        // Load initial count
        this.notificationService.loadUnreadCount(userId);

        // Subscribe to unread count changes
        this.subscriptions.push(
          this.notificationService.getUnreadCount().subscribe(count => {
            this.notificationsCount = count;
          })
        );

        // Subscribe to real-time notifications
        this.notificationService.subscribeToNotifications(userId);

        // Subscribe to new notifications for popup display
        this.subscriptions.push(
          this.notificationService.newNotification$.subscribe(notification => {
            this.showNotificationPopup(notification);
          })
        );
      }
    } catch (error) {
      console.error('Error loading notifications count:', error);
    }
  }

  /**
   * Show notification popup toast at the top of the screen
   * Works at any state/route when user is logged in
   */
  async showNotificationPopup(notification: Notification) {
    // Only show popup if user is logged in
    if (!this.isLoggedIn) {
      return;
    }

    // Create buttons array
    const buttons: any[] = [];

    // Add "View Order" button if order_id exists
    if (notification.order_id != null) {
      buttons.push({
        text: 'View Order',
        handler: () => {
          // Mark as read when user clicks to view
          const userId = this.getCurrentUserId();
          if (userId && !notification.is_read) {
            this.notificationService.markAsRead(notification.id, userId);
          }
          // Navigate to orders page with orderId query param
          this.router.navigate(['/orders-for-buyer'], {
            queryParams: { orderId: notification.order_id }
          });
        }
      });
    }

    // Add "Dismiss" button
    buttons.push({
      text: 'Dismiss',
      role: 'cancel'
    });

    // Create and show toast
    const toast = await this.toastController.create({
      message: `<div class="notification-toast-content">
        <strong>${this.escapeHtml(notification.title)}</strong><br>
        <span>${this.escapeHtml(notification.message)}</span>
      </div>`,
      duration: 8000, // Show for 8 seconds
      position: 'top',
      color: 'primary',
      buttons: buttons,
      cssClass: 'notification-toast-popup',
      animated: true,
      keyboardClose: true,
      mode: 'ios'
    });

    await toast.present();

    // Also mark as read when toast is dismissed (after timeout or manual dismiss)
    toast.onDidDismiss().then(() => {
      const userId = this.getCurrentUserId();
      if (userId && !notification.is_read) {
        // Small delay to allow navigation if "View Order" was clicked
        setTimeout(() => {
          this.notificationService.markAsRead(notification.id, userId);
        }, 500);
      }
    });
  }

  /**
   * Get current user ID from localStorage
   */
  private getCurrentUserId(): string | null {
    try {
      const storedUser = localStorage.getItem('zellamart_user');
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        return parsedUser.uid || parsedUser.id || null;
      }
    } catch (error) {
      console.error('Error getting current user ID:', error);
    }
    return null;
  }

  /**
   * Escape HTML to prevent XSS
   */
  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // async loadSalesCount() {
  //   this.subscriptions.push(
  //     this.orderService.getOrderCount().subscribe(count => {
  //       this.salesCount = count;
  //     })
  //   );
  // }

  

  async logout() {
    // Show loading
    const loading = await this.loadingCtrl.create({
      message: 'Logging out...',
      spinner: 'crescent',
      backdropDismiss: false
    });
    await loading.present();
  
    try {
      // Close side menu (if any)
      await this.closeMenu();
  
      // Clear user immediately before logout
      this.user = null;
      this.cdr.detectChanges();
  
      // Wait for auth service logout
      await firstValueFrom(this.authService.logout());
  
      // Clear user session
      localStorage.removeItem('zellamart_user');
      
      // Clear counts
      this.cartCount = 0;
      this.customerOrdersCount = 0;
      this.sellerOrdersCount = 0;
      this.messagesCount = 0;
      this.notificationsCount = 0;
      
      // Force change detection to update menu immediately
      this.cdr.detectChanges();
  
      // Navigate to login
      this.router.navigate(['/login']);
    } catch (err) {
      console.error('Logout failed:', err);
      // Still clear user on error
      this.user = null;
      this.cdr.detectChanges();
    } finally {
      // Dismiss loading
      loading.dismiss();
    }
  }

  get isLoggedIn(): boolean {
    // Check if user exists in component
    if (this.user) {
      return true;
    }
    
    // Fallback: check localStorage
    try {
      const storedUser = localStorage.getItem('zellamart_user');
      return !!storedUser;
    } catch {
      return false;
    }
  }

  async navigateToLogin() {
    await this.closeMenu();
    this.router.navigate(['/login']);
  }

  async onMenuItemClick() {
    await this.closeMenu();
  }
}
