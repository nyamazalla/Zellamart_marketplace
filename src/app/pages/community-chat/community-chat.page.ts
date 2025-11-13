import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController, IonContent } from '@ionic/angular';
import { SupabaseService } from '../../services/supabase.service';

interface CommunityMessage {
  id: number | string;
  user_id: string;
  message?: string; // Database column name
  content?: string; // Mapped from message for component use
  parent_id?: number | string | null;
  created_at: string;
  username?: string;
  avatar_url?: string;
  senderName?: string; // Mapped from username
  senderAvatar?: string; // Mapped from avatar_url
  role?: string; // User role (admin, customer, etc.)
  replies?: CommunityMessage[];
}

@Component({
  selector: 'app-community-chat',
  templateUrl: './community-chat.page.html',
  styleUrls: ['./community-chat.page.scss'],
  standalone: false,
})
export class CommunityChatPage implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild(IonContent, { static: false }) content!: IonContent;
  
  messages: CommunityMessage[] = [];
  newMessage = '';
  replyToMessage: CommunityMessage | null = null;
  replyText = '';
  currentUserId: string | null = null;
  currentUserName: string = '';
  currentUserAvatar: string = '';
  currentUserRole: string = 'customer';
  isLoading = false;
  private messagesChannel: any = null;
  private shouldScroll = false;

  constructor(
    private supabaseService: SupabaseService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController
  ) {}

  async ngOnInit() {
    await this.loadCurrentUser();
    if (!this.currentUserId) {
      await this.showToast('Please log in to participate in the community chat', 'warning');
      this.router.navigate(['/login']);
      return;
    }
    
    await this.loadMessages();
    this.subscribeToMessages();
  }

  ngOnDestroy() {
    if (this.messagesChannel) {
      this.supabaseService.unsubscribe(this.messagesChannel);
    }
  }

  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  private async loadCurrentUser() {
    try {
      const savedUser = localStorage.getItem('zellamart_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        this.currentUserId = parsed.uid || parsed.id || null;
        this.currentUserName = parsed.firstname && parsed.lastname 
          ? `${parsed.firstname} ${parsed.lastname}`.trim()
          : parsed.displayname || parsed.email || 'Anonymous';
        this.currentUserAvatar = parsed.profileimageurl || '';
        // Store current user role for quick access
        this.currentUserRole = parsed.role || 'customer';
      }
    } catch (_) {
      this.currentUserId = null;
    }
  }

  async loadMessages() {
    this.isLoading = true;
    try {
      const loadedMessages = await this.supabaseService.getCommunityMessages(100);
      // Load role information for each message
      const messagesWithRoles = await Promise.all(
        (loadedMessages || []).map(async (message: CommunityMessage) => {
          if (!message.role && message.user_id) {
            message.role = await this.loadUserRole(message.user_id);
          }
          // Also load roles for replies
          if (message.replies && message.replies.length > 0) {
            message.replies = await Promise.all(
              message.replies.map(async (reply: CommunityMessage) => {
                if (!reply.role && reply.user_id) {
                  reply.role = await this.loadUserRole(reply.user_id);
                }
                return reply;
              })
            );
          }
          return message;
        })
      );
      this.messages = messagesWithRoles;
      this.shouldScroll = true;
    } catch (error: any) {
      console.error('Error loading messages:', error);
      await this.showToast('Failed to load messages. Please try again.', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  subscribeToMessages() {
    try {
      this.messagesChannel = this.supabaseService.subscribeToCommunityMessages((newMessage: any) => {
        this.handleNewMessage(newMessage);
      });
    } catch (error) {
      console.error('Error subscribing to messages:', error);
    }
  }

  private handleNewMessage(newMessage: CommunityMessage) {
    // Ensure role is set if not already present
    if (!newMessage.role && newMessage.user_id) {
      this.loadUserRole(newMessage.user_id).then(role => {
        newMessage.role = role;
      });
    }

    if (!newMessage.parent_id) {
      // Top-level message
      const exists = this.messages.find(m => m.id === newMessage.id);
      if (!exists) {
        this.messages.unshift(newMessage);
        this.shouldScroll = false; // Don't auto-scroll for new top-level messages
      }
    } else {
      // Reply to existing message
      const parentMessage = this.messages.find(m => m.id === newMessage.parent_id);
      if (parentMessage) {
        if (!parentMessage.replies) {
          parentMessage.replies = [];
        }
        const replyExists = parentMessage.replies.find(r => r.id === newMessage.id);
        if (!replyExists) {
          parentMessage.replies.push(newMessage);
          this.shouldScroll = true; // Scroll for replies
        }
      }
    }
  }

  /**
   * Load user role from database
   */
  private async loadUserRole(userId: string): Promise<string> {
    try {
      const { data: userData, error } = await this.supabaseService.getUserById(userId);
      if (!error && userData && userData.length > 0) {
        return userData[0].role || 'customer';
      }
    } catch (error) {
      console.error('Error loading user role:', error);
    }
    return 'customer';
  }

  async sendMessage() {
    if (!this.newMessage.trim() || !this.currentUserId) {
      return;
    }

    if (this.newMessage.trim().length > 2000) {
      await this.showToast('Message is too long. Maximum 2000 characters allowed.', 'warning');
      return;
    }

    const messageContent = this.newMessage.trim();
    this.newMessage = '';

    try {
      const newMsg = await this.supabaseService.postCommunityMessage(
        this.currentUserId,
        messageContent,
        this.currentUserName,
        this.currentUserAvatar || undefined
      );
      
      // Message will be added via realtime subscription, but add optimistically
      if (newMsg && !this.messages.find(m => m.id === newMsg.id)) {
        this.messages.unshift({
          ...newMsg,
          senderName: this.currentUserName,
          senderAvatar: this.currentUserAvatar,
          content: messageContent,
          role: this.currentUserRole,
          replies: []
        });
      }
      
      this.shouldScroll = false;
    } catch (error: any) {
      console.error('Error sending message:', error);
      this.newMessage = messageContent;
      await this.showToast(error?.message || 'Failed to send message. Please try again.', 'danger');
    }
  }

  startReply(message: CommunityMessage) {
    this.replyToMessage = message;
    this.replyText = '';
    setTimeout(() => {
      const replyInput = document.getElementById('reply-input');
      if (replyInput) {
        replyInput.focus();
      }
    }, 100);
  }

  cancelReply() {
    this.replyToMessage = null;
    this.replyText = '';
  }

  async sendReply() {
    if (!this.replyText.trim() || !this.currentUserId || !this.replyToMessage) {
      return;
    }

    if (this.replyText.trim().length > 1000) {
      await this.showToast('Reply is too long. Maximum 1000 characters allowed.', 'warning');
      return;
    }

    const replyContent = this.replyText.trim();
    this.replyText = '';

    try {
      const newReply = await this.supabaseService.postCommunityMessage(
        this.currentUserId,
        replyContent,
        this.currentUserName,
        this.currentUserAvatar || undefined,
        this.replyToMessage.id
      );

      // Add reply optimistically
      if (this.replyToMessage && newReply) {
        if (!this.replyToMessage.replies) {
          this.replyToMessage.replies = [];
        }
        const replyExists = this.replyToMessage.replies.find(r => r.id === newReply.id);
        if (!replyExists) {
          this.replyToMessage.replies.push({
            ...newReply,
            senderName: this.currentUserName,
            senderAvatar: this.currentUserAvatar,
            content: replyContent,
            role: this.currentUserRole
          });
        }
      }

      this.replyToMessage = null;
      this.shouldScroll = true;
    } catch (error: any) {
      console.error('Error sending reply:', error);
      this.replyText = replyContent;
      await this.showToast(error?.message || 'Failed to send reply. Please try again.', 'danger');
    }
  }

  isMyMessage(message: CommunityMessage): boolean {
    return message.user_id === this.currentUserId;
  }

  /**
   * Get display name for a message sender
   * If the sender is an admin, return "admin" instead of their actual name
   */
  getDisplayName(message: CommunityMessage): string {
    if (this.isAdmin(message)) {
      return 'admin';
    }
    return message.senderName || 'Anonymous';
  }

  /**
   * Check if a message is from an admin user
   */
  isAdmin(message: CommunityMessage): boolean {
    return message.role === 'admin';
  }

  /**
   * Get user avatar URL with fallback placeholder
   */
  getUserAvatar(message: CommunityMessage): string {
    if (message.senderAvatar && message.senderAvatar.trim() !== '') {
      return message.senderAvatar;
    }
    // Generate a consistent placeholder based on user_id
    const userId = message.user_id || '';
    const placeholderIndex = userId ? (userId.toString().charCodeAt(0) % 70) + 1 : 1;
    return `https://i.pravatar.cc/150?img=${placeholderIndex}`;
  }

  /**
   * Get current user avatar URL with fallback placeholder
   */
  getCurrentUserAvatar(): string {
    if (this.currentUserAvatar && this.currentUserAvatar.trim() !== '') {
      return this.currentUserAvatar;
    }
    // Generate a consistent placeholder based on currentUserId
    const placeholderIndex = this.currentUserId ? (this.currentUserId.toString().charCodeAt(0) % 70) + 1 : 1;
    return `https://i.pravatar.cc/150?img=${placeholderIndex}`;
  }

  /**
   * Handle image load errors - replace with placeholder
   */
  onImageError(event: any) {
    const img = event.target;
    if (img && !img.src.includes('pravatar.cc')) {
      // Only replace if it's not already a placeholder
      const placeholderIndex = Math.floor(Math.random() * 70) + 1;
      img.src = `https://i.pravatar.cc/150?img=${placeholderIndex}`;
    }
  }

  formatTime(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    
    // Check if it's today
    const isToday = date.toDateString() === now.toDateString();
    
    // Check if it's yesterday
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = date.toDateString() === yesterday.toDateString();
    
    // Format time
    const timeOptions: Intl.DateTimeFormatOptions = { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true
    };
    const timeStr = date.toLocaleTimeString('en-US', timeOptions);
    
    if (isToday) {
      return `Today, ${timeStr}`;
    } else if (isYesterday) {
      return `Yesterday, ${timeStr}`;
    } else {
      // Show date and time for older messages
      const dateOptions: Intl.DateTimeFormatOptions = {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      };
      return date.toLocaleString('en-US', dateOptions);
    }
  }

  formatFullDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'long', 
      day: 'numeric', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async refreshMessages(event: any) {
    await this.loadMessages();
    event.target.complete();
  }

  private async scrollToBottom() {
    try {
      await this.content.scrollToBottom(300);
    } catch (error) {
      console.error('Error scrolling to bottom:', error);
    }
  }

  handleKeyDown(event: Event) {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.key === 'Enter' && !keyboardEvent.shiftKey) {
      keyboardEvent.preventDefault();
      this.sendMessage();
    }
  }

  private async showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }
}
