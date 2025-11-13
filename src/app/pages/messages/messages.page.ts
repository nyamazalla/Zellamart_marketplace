import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController, ModalController } from '@ionic/angular';
import { SupabaseService } from '../../services/supabase.service';
import { UserSelectionModal } from './user-selection-modal.component';

interface Conversation {
  id: string;
  otherUser: {
    id: string;
    name: string;
    avatar?: string;
    role?: string;
  };
  last_message?: string;
  last_message_at?: string;
  created_at: string;
  updated_at: string;
}

@Component({
  selector: 'app-messages',
  templateUrl: './messages.page.html',
  styleUrls: ['./messages.page.scss'],
  standalone: false
})
export class MessagesPage implements OnInit, OnDestroy {
  conversations: Conversation[] = [];
  filteredConversations: Conversation[] = [];
  searchQuery = '';
  selectedFilter = 'all';
  isLoading = true;
  currentUserId = '';
  private messagesChannel: any = null;
  unreadCount = 0;

  filterOptions = [
    { value: 'all', label: 'All Chats', icon: 'chatbubbles-outline' },
    { value: 'unread', label: 'Unread', icon: 'mail-unread-outline' }
  ];

  constructor(
    private supabaseService: SupabaseService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private modalController: ModalController
  ) {}

  async ngOnInit() {
    try {
      await this.loadCurrentUser();
      if (this.currentUserId) {
        await this.loadConversations();
        this.subscribeToConversations();
        await this.loadUnreadCount();
      } else {
        // User not logged in - show error and redirect
        const toast = await this.toastController.create({
          message: 'Please log in to view conversations',
          duration: 2000,
          color: 'warning'
        });
        await toast.present();
      }
    } catch (error: any) {
      console.error('Error initializing messages page:', error);
      this.isLoading = false;
    }
  }

  ngOnDestroy() {
    try {
      if (this.messagesChannel) {
        this.supabaseService.unsubscribe(this.messagesChannel);
        this.messagesChannel = null;
      }
    } catch (error) {
      console.error('Error unsubscribing from conversations:', error);
    }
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

  async loadConversations() {
    if (!this.currentUserId) {
      this.isLoading = false;
      return;
    }

    this.isLoading = true;
    let loader: HTMLIonLoadingElement | null = null;
    
    try {
      loader = await this.loadingController.create({ 
        message: 'Loading conversations...',
        duration: 5000
      });
      await loader.present();

      const data = await this.supabaseService.getConversations(this.currentUserId);
      this.conversations = Array.isArray(data) ? data : [];
        this.filterConversations();
    } catch (error: any) {
      console.error('Error loading conversations:', error);
      const errorMessage = error?.message || 'Failed to load conversations. Please try again.';
      const toast = await this.toastController.create({
        message: errorMessage,
        duration: 3000,
        color: 'danger'
      });
      await toast.present();
      this.conversations = [];
      this.filteredConversations = [];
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

  async loadUnreadCount() {
    if (!this.currentUserId) return;
    try {
      this.unreadCount = await this.supabaseService.getUnreadCount(this.currentUserId);
    } catch (error) {
      console.error('Error loading unread count:', error);
    }
  }

  subscribeToConversations() {
    if (!this.currentUserId) return;

    try {
      // Subscribe to conversation updates
      this.messagesChannel = this.supabaseService.subscribeToConversations(
        this.currentUserId,
        async (payload: any) => {
          try {
            // Reload conversations when updated
            await this.loadConversations();
            await this.loadUnreadCount();
          } catch (error: any) {
            console.error('Error in conversation subscription callback:', error);
            // Don't show toast here to avoid spam
          }
        }
      );
    } catch (error: any) {
      console.error('Error subscribing to conversations:', error);
    }
  }

  filterConversations() {
    let filtered = [...this.conversations];

    // Apply search filter
    if (this.searchQuery) {
      filtered = filtered.filter(conv => {
        const otherUserName = conv.otherUser?.name || '';
        const lastMessage = conv.last_message || '';
        return otherUserName.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
               lastMessage.toLowerCase().includes(this.searchQuery.toLowerCase());
      });
    }

    // Sort by updated_at (most recent first)
    filtered.sort((a, b) => {
      const aTime = new Date(a.updated_at || a.created_at).getTime();
      const bTime = new Date(b.updated_at || b.created_at).getTime();
      return bTime - aTime;
    });

    this.filteredConversations = filtered;
  }

  onSearchChange(event: any) {
    this.searchQuery = event.detail.value || '';
    this.filterConversations();
  }

  onFilterChange(event: any) {
    this.selectedFilter = event.detail.value;
    this.filterConversations();
  }

  goToConversation(conversationId: string) {
    this.router.navigate(['/conversation', conversationId]);
  }

  async startChatWithUser(userId: string) {
    if (!this.currentUserId || !userId) return;

    const loader = await this.loadingController.create({
      message: 'Starting conversation...'
    });
    await loader.present();

    try {
      const conversation = await this.supabaseService.getOrCreateConversation(
        this.currentUserId,
        userId
      );

      if (conversation) {
        await loader.dismiss();
        this.router.navigate(['/conversation', conversation.id]);
      } else {
        throw new Error('Failed to create conversation');
      }
    } catch (error: any) {
      await loader.dismiss();
      const toast = await this.toastController.create({
        message: 'Failed to start conversation',
        duration: 2000,
        color: 'danger'
      });
      await toast.present();
    }
  }

  formatMessageTime(dateString?: string): string {
    if (!dateString) return '';

    try {
      const date = new Date(dateString);
      
      // Check if date is valid
      if (isNaN(date.getTime())) {
        return '';
      }

      const now = new Date();
      const diff = now.getTime() - date.getTime();
      
      // Handle negative diff (future dates)
      if (diff < 0) {
        return 'Just now';
      }

      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);

      if (minutes < 1) {
        return 'Just now';
      } else if (minutes < 60) {
        return `${minutes}m`;
      } else if (hours < 24) {
        return `${hours}h`;
      } else if (days < 7) {
        return `${days}d`;
      } else {
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }
    } catch (error) {
      console.error('Error formatting message time:', error);
      return '';
    }
  }

  async refreshConversations(event: any) {
    try {
      await Promise.all([
        this.loadConversations(),
        this.loadUnreadCount()
      ]);
    } catch (error) {
      console.error('Error refreshing conversations:', error);
    } finally {
      if (event?.target) {
        event.target.complete();
      }
    }
  }

  async openUserSelectionModal() {
    if (!this.currentUserId) {
      const toast = await this.toastController.create({
        message: 'Please log in to start a conversation',
        duration: 2000,
        color: 'warning'
      });
      await toast.present();
      return;
    }

    const modal = await this.modalController.create({
      component: UserSelectionModal,
      componentProps: {
        currentUserId: this.currentUserId,
        supabaseService: this.supabaseService
      },
      breakpoints: [0, 0.75, 1],
      initialBreakpoint: 0.75
    });

    await modal.present();

    const { data } = await modal.onWillDismiss();
    if (data && data.conversationId) {
      // Navigate directly to conversation
      this.router.navigate(['/conversation', data.conversationId]);
    }
  }

  /**
   * Get display name for a conversation's other user
   * If the user is an admin, return "admin" instead of their actual name
   */
  getDisplayName(conversation: Conversation): string {
    if (conversation.otherUser?.role === 'admin') {
      return 'admin';
    }
    return conversation.otherUser?.name || 'Unknown User';
  }

  /**
   * Check if a conversation is with an admin user
   */
  isAdminConversation(conversation: Conversation): boolean {
    return conversation.otherUser?.role === 'admin';
  }
}
