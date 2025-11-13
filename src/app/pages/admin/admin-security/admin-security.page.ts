import { Component, OnInit } from '@angular/core';
import { ToastController, LoadingController } from '@ionic/angular';
import { SupabaseService } from '../../../services/supabase.service';

@Component({
  selector: 'app-admin-security',
  templateUrl: './admin-security.page.html',
  styleUrls: ['./admin-security.page.scss'],
  standalone: false,
})
export class AdminSecurityPage implements OnInit {
  securityStats = {
    suspiciousUsers: 0,
    blockedAccounts: 0,
    recentLogins: 0,
    failedAttempts: 0
  };

  accessLogs: any[] = [];
  fraudAlerts: any[] = [];
  isLoading = false;

  constructor(
    private toastController: ToastController,
    private loadingController: LoadingController,
    private supabaseService: SupabaseService
  ) {}

  async ngOnInit() {
    await this.loadSecurityData();
  }

  async loadSecurityData() {
    this.isLoading = true;
    try {
      // Load all data in parallel for better performance
      await Promise.all([
        this.fetchAuthLogs(),
        this.loadSecurityStats(),
        this.loadFraudAlerts()
      ]);

      // If no auth logs, try to get real user activity
      if (this.accessLogs.length === 0 || (this.accessLogs.length === 1 && this.accessLogs[0].user === 'System')) {
        await this.fetchRealUserActivity();
      }
    } catch (error) {
      console.error('Error loading security data:', error);
      await this.presentToast('Failed to load security data', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  async fetchAuthLogs() {
    try {
      // Try to fetch from auth.audit_log_entries
      const { data, error } = await this.supabaseService.supabaseClient
        .from('auth.audit_log_entries')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(6);

      if (error) {
        console.warn('Could not fetch from auth.audit_log_entries, trying alternative:', error);
        // Fallback: Try to get from a custom logs table if auth logs aren't accessible
        await this.fetchCustomLogs();
        return;
      }

      if (data && data.length > 0) {
        this.accessLogs = data.map((log: any) => ({
          user: log.email || log.user_email || log.user_id || 'Unknown',
          action: this.mapAuthAction(log.action || log.event_type || 'Unknown'),
          ip: log.ip_address || log.client_ip || 'N/A',
          timestamp: new Date(log.created_at || log.timestamp || Date.now()),
          status: this.determineStatus(log),
          metadata: log
        }));
      } else {
        // If no data, try custom logs table
        await this.fetchCustomLogs();
      }
    } catch (error) {
      console.error('Error fetching auth logs:', error);
      await this.fetchCustomLogs();
    }
  }

  async fetchCustomLogs() {
    try {
      // Try to fetch from a custom access_logs table if it exists
      const { data, error } = await this.supabaseService.supabaseClient
        .from('access_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(6);

      if (error) {
        console.warn('Could not fetch from access_logs table:', error);
        // Don't load mock data, will try real user activity instead
        return;
      }

      if (data && data.length > 0) {
        this.accessLogs = data.map((log: any) => ({
          user: log.user_email || log.user_id || log.user || 'Unknown',
          action: log.action || 'Unknown',
          ip: log.ip_address || log.ip || 'N/A',
          timestamp: new Date(log.created_at || log.timestamp),
          status: log.status || 'success',
          metadata: log
        }));
      }
    } catch (error) {
      console.error('Error fetching custom logs:', error);
    }
  }

  loadMockLogs() {
    // Fallback mock data if no logs are available
    this.accessLogs = [
      {
        user: 'System',
        action: 'System Initialization',
        ip: '127.0.0.1',
        timestamp: new Date(),
        status: 'success'
      }
    ];
  }

  mapAuthAction(action: string): string {
    const actionMap: { [key: string]: string } = {
      'user_signedup': 'User Signup',
      'user_login': 'Login',
      'user_logout': 'Logout',
      'user_token_refreshed': 'Token Refreshed',
      'user_password_recovery_requested': 'Password Recovery',
      'user_password_recovered': 'Password Recovered',
      'user_email_changed': 'Email Changed',
      'user_updated': 'User Updated',
      'login_attempt': 'Login Attempt',
      'failed_login': 'Failed Login'
    };
    return actionMap[action] || action.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  }

  determineStatus(log: any): string {
    if (log.error || log.failed || log.status === 'failed') {
      return 'failed';
    }
    if (log.action && log.action.includes('failed')) {
      return 'failed';
    }
    return 'success';
  }

  async loadSecurityStats() {
    try {
      // Get all users to calculate stats
      const { data: allUsers, error: usersError } = await this.supabaseService.supabaseClient
        .from('users')
        .select('id, isactive, email, createdat, role, isemailverified, isphoneverified');

      if (!usersError && allUsers) {
        // Blocked accounts
        this.securityStats.blockedAccounts = allUsers.filter((u: any) => !u.isactive).length;

        // Recent logins - users created in last 7 days
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        this.securityStats.recentLogins = allUsers.filter((u: any) => {
          const createdDate = new Date(u.createdat || u.createdAt || 0);
          return createdDate >= sevenDaysAgo;
        }).length;

        // Suspicious users - unverified accounts or accounts with unusual patterns
        this.securityStats.suspiciousUsers = allUsers.filter((u: any) => {
          return (!u.isemailverified && !u.isphoneverified) || 
                 (!u.isactive && u.role !== 'admin');
        }).length;
      }

      // Calculate failed attempts from logs
      this.securityStats.failedAttempts = this.accessLogs.filter(
        log => log.status === 'failed'
      ).length;

      // Also try to derive from recent orders for additional insights
      const { data: recentOrders } = await this.supabaseService.supabaseClient
        .from('orders')
        .select('id, created_at, payment_status, order_status')
        .order('created_at', { ascending: false })
        .limit(100);

      if (recentOrders) {
        // Count failed payment attempts
        const failedPayments = recentOrders.filter((o: any) => 
          o.payment_status === 'failed' || o.payment_status === 'cancelled'
        ).length;
        
        if (failedPayments > 0) {
          this.securityStats.failedAttempts += Math.floor(failedPayments / 10); // Scale it down
        }
      }
    } catch (error) {
      console.error('Error loading security stats:', error);
    }
  }

  async loadFraudAlerts() {
    try {
      const alerts: any[] = [];

      // Check for multiple accounts with same email pattern (potential fraud)
      const { data: users } = await this.supabaseService.supabaseClient
        .from('users')
        .select('email, isactive, createdat');

      if (users && users.length > 0) {
        // Group by email domain
        const domainCounts = new Map<string, number>();
        users.forEach((u: any) => {
          if (u.email) {
            const domain = u.email.split('@')[1];
            domainCounts.set(domain, (domainCounts.get(domain) || 0) + 1);
          }
        });

        // Check for suspicious domains
        for (const [domain, count] of domainCounts.entries()) {
          if (count > 5) {
            alerts.push({
              type: 'Multiple Accounts',
              description: `${count} accounts registered from ${domain} domain`,
              severity: count > 10 ? 'high' : 'medium',
              timestamp: new Date(),
              action: 'review'
            });
          }
        }

        // Check for recently blocked accounts
        const blockedAccounts = users.filter((u: any) => !u.isactive);
        if (blockedAccounts.length > 0) {
          const recentBlocked = blockedAccounts.filter((u: any) => {
            const blockedDate = new Date(u.createdat || 0);
            const oneDayAgo = new Date();
            oneDayAgo.setDate(oneDayAgo.getDate() - 1);
            return blockedDate >= oneDayAgo;
          });

          if (recentBlocked.length > 0) {
            alerts.push({
              type: 'Recent Blockings',
              description: `${recentBlocked.length} account(s) blocked in the last 24 hours`,
              severity: recentBlocked.length > 3 ? 'high' : 'medium',
              timestamp: new Date(),
              action: 'review'
            });
          }
        }
      }

      // Check for suspicious orders
      const { data: orders } = await this.supabaseService.supabaseClient
        .from('orders')
        .select('id, total, payment_status, created_at')
        .eq('payment_status', 'failed')
        .order('created_at', { ascending: false })
        .limit(50);

      if (orders && orders.length > 0) {
        const recentFailures = orders.filter((o: any) => {
          const orderDate = new Date(o.created_at);
          const oneHourAgo = new Date();
          oneHourAgo.setHours(oneHourAgo.getHours() - 1);
          return orderDate >= oneHourAgo;
        });

        if (recentFailures.length > 5) {
          alerts.push({
            type: 'Payment Fraud Alert',
            description: `${recentFailures.length} failed payment attempts in the last hour`,
            severity: 'high',
            timestamp: new Date(),
            action: 'investigate'
          });
        }
      }

      // Add alerts from access logs
      const failedLogins = this.accessLogs.filter(log => log.status === 'failed');
      if (failedLogins.length > 0) {
        const recentFailures = failedLogins.filter(log => {
          const logDate = new Date(log.timestamp);
          const oneHourAgo = new Date();
          oneHourAgo.setHours(oneHourAgo.getHours() - 1);
          return logDate >= oneHourAgo;
        });

        if (recentFailures.length > 3) {
          alerts.push({
            type: 'Login Attempts',
            description: `${recentFailures.length} failed login attempts detected in the last hour`,
            severity: 'high',
            timestamp: new Date(),
            action: 'secure'
          });
        }
      }

      this.fraudAlerts = alerts.sort((a, b) => {
        const severityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
        return (severityOrder[b.severity as keyof typeof severityOrder] || 0) - 
               (severityOrder[a.severity as keyof typeof severityOrder] || 0);
      });
    } catch (error) {
      console.error('Error loading fraud alerts:', error);
      this.fraudAlerts = [];
    }
  }

  async fetchRealUserActivity() {
    try {
      // Try to get user activity from users table and orders
      const { data: recentUsers, error } = await this.supabaseService.supabaseClient
        .from('users')
        .select('id, email, firstname, lastname, createdat, updatedat, isactive')
        .order('updatedat', { ascending: false })
        .limit(6);

      if (!error && recentUsers && recentUsers.length > 0) {
        // Transform user data into activity logs
        const activityLogs = await Promise.all(
          recentUsers.map(async (user: any) => {
            // Try to get last order for this user
            const { data: lastOrder } = await this.supabaseService.supabaseClient
              .from('orders')
              .select('created_at, order_status')
              .eq('user_id', user.id)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();

            return {
              user: user.email || `${user.firstname || ''} ${user.lastname || ''}`.trim() || 'Unknown User',
              action: lastOrder ? 'Order Placed' : 'Account Activity',
              ip: 'N/A', // IP not available in users table
              timestamp: new Date(user.updatedat || user.createdat || Date.now()),
              status: user.isactive ? 'success' : 'failed',
              metadata: { userId: user.id, hasOrders: !!lastOrder }
            };
          })
        );

        if (activityLogs.length > 0) {
          this.accessLogs = activityLogs;
        }
      }
    } catch (error) {
      console.error('Error fetching real user activity:', error);
    }
  }

  async refreshLogs(event?: any) {
    await this.loadSecurityData();
    if (event) {
      event.target.complete();
    }
  }

  formatDate(date: Date | string): string {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'top'
    });
    await toast.present();
  }

  getStatusColor(status: string): string {
    return status === 'success' ? 'success' : 'danger';
  }

  getSeverityColor(severity: string): string {
    const colors: { [key: string]: string } = {
      'high': 'danger',
      'medium': 'warning',
      'low': 'primary'
    };
    return colors[severity] || 'medium';
  }
}

