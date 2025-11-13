import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastController, LoadingController } from '@ionic/angular';
import { SupabaseService } from '../../services/supabase.service';

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  senderName?: string;
  senderAvatar?: string;
  senderRole?: string;
  content: string;
  created_at: string;
  is_read: boolean;
}

interface Conversation {
  id: string;
  user1_id: string;
  user2_id: string;
  otherUser?: {
    id: string;
    name: string;
    avatar?: string;
    role?: string;
  };
  last_message?: string;
  last_message_at?: string;
}

@Component({
  selector: 'app-conversation',
  templateUrl: './conversation.page.html',
  styleUrls: ['./conversation.page.scss'],
  standalone: false
})
export class ConversationPage implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messageContainer', { static: false }) messageContainer!: ElementRef;
  conversation: Conversation | null = null;
  messages: Message[] = [];
  newMessage = '';
  isLoading = true;
  currentUserId = '';
  otherUserId = '';
  private messagesChannel: any = null;
  private shouldScroll = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private supabaseService: SupabaseService,
    private toastController: ToastController,
    private loadingController: LoadingController
  ) {}

  async ngOnInit() {
    try {
      await this.loadCurrentUser();
      
      if (!this.currentUserId) {
        const toast = await this.toastController.create({
          message: 'Please log in to view conversations',
          duration: 2000,
          color: 'warning'
        });
        await toast.present();
        this.router.navigate(['/messages']);
        return;
      }

      const conversationId = this.route.snapshot.paramMap.get('id');
      if (!conversationId) {
        const toast = await this.toastController.create({
          message: 'Invalid conversation',
          duration: 2000,
          color: 'danger'
        });
        await toast.present();
        this.router.navigate(['/messages']);
        return;
      }

      await Promise.all([
        this.loadConversation(conversationId),
        this.loadMessages(conversationId)
      ]);
      
      this.subscribeToMessages(conversationId);
      this.markMessagesAsRead(conversationId);
    } catch (error: any) {
      console.error('Error initializing conversation page:', error);
      this.isLoading = false;
      this.router.navigate(['/messages']);
    }
  }

  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  ngOnDestroy() {
    try {
      if (this.messagesChannel) {
        this.supabaseService.unsubscribe(this.messagesChannel);
        this.messagesChannel = null;
      }
    } catch (error) {
      console.error('Error unsubscribing from messages:', error);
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

  async loadConversation(conversationId: string) {
    if (!conversationId || !this.currentUserId) {
            this.router.navigate(['/messages']);
      return;
    }

    try {
      // Get conversation details
      const { data, error } = await this.supabaseService.supabaseClient
        .from('conversations')
        .select(`
          *,
          user1:users!conversations_user1_id_fkey(id, firstname, lastname, profileimageurl, role),
          user2:users!conversations_user2_id_fkey(id, firstname, lastname, profileimageurl, role)
        `)
        .eq('id', conversationId)
        .single();

      if (error) throw error;
      if (!data) {
        throw new Error('Conversation not found');
      }

      // Verify user is a participant
      if (data.user1_id !== this.currentUserId && data.user2_id !== this.currentUserId) {
        throw new Error('You do not have access to this conversation');
      }

      // Determine other user
      const otherUser = data.user1_id === this.currentUserId ? data.user2 : data.user1;
      this.otherUserId = otherUser?.id || '';

      // Check if other user is admin
      const otherUserRole = otherUser?.role || 'customer';
      const displayName = otherUserRole === 'admin' 
        ? 'admin' 
        : `${otherUser?.firstname || ''} ${otherUser?.lastname || ''}`.trim() || 'Unknown User';

      this.conversation = {
        ...data,
        otherUser: {
          id: otherUser?.id || '',
          name: displayName,
          avatar: otherUser?.profileimageurl,
          role: otherUserRole
        }
      };
    } catch (error: any) {
      console.error('Error loading conversation:', error);
      const errorMessage = error?.message || 'Failed to load conversation';
      const toast = await this.toastController.create({
        message: errorMessage,
        duration: 3000,
        color: 'danger'
      });
      await toast.present();
      this.router.navigate(['/messages']);
    }
  }

  async loadMessages(conversationId: string) {
    if (!conversationId) {
      this.isLoading = false;
      return;
    }

    this.isLoading = true;
    try {
      const data = await this.supabaseService.getMessages(conversationId, 100);
      this.messages = Array.isArray(data) ? data : [];
      this.shouldScroll = true;
    } catch (error: any) {
      console.error('Error loading messages:', error);
      const errorMessage = error?.message || 'Failed to load messages. Please try again.';
      const toast = await this.toastController.create({
        message: errorMessage,
        duration: 3000,
        color: 'danger'
      });
      await toast.present();
      this.messages = [];
    } finally {
        this.isLoading = false;
    }
  }

  subscribeToMessages(conversationId: string) {
    if (!conversationId) return;

    try {
      this.messagesChannel = this.supabaseService.subscribeToMessages(
        conversationId,
        (newMessage: Message) => {
          try {
            // Validate message
            if (!newMessage || !newMessage.id) {
              console.warn('Invalid message received:', newMessage);
              return;
            }

            // Avoid duplicates
            if (!this.messages.find(m => m.id === newMessage.id)) {
              this.messages.push(newMessage);
              this.shouldScroll = true;
              
              // Mark as read if I'm the recipient
              if (newMessage.sender_id !== this.currentUserId) {
                this.markMessagesAsRead(conversationId);
              }
            }
          } catch (error: any) {
            console.error('Error handling new message:', error);
          }
        }
      );
    } catch (error: any) {
      console.error('Error subscribing to messages:', error);
    }
  }

  async sendMessage() {
    if (!this.newMessage.trim() || !this.conversation || !this.currentUserId) {
      return;
    }

    // Validate message length
    const messageContent = this.newMessage.trim();
    if (messageContent.length > 1000) {
      const toast = await this.toastController.create({
        message: 'Message is too long. Maximum 1000 characters allowed.',
        duration: 2000,
        color: 'warning'
      });
      await toast.present();
      return;
    }

    // Clear input immediately for better UX
    this.newMessage = '';

    try {
      // Send message and get the response immediately
      const newMessage = await this.supabaseService.sendMessage(
        this.conversation.id,
        this.currentUserId,
        messageContent
      );

      // Add message immediately to the array (optimistic update)
      if (newMessage && !this.messages.find(m => m.id === newMessage.id)) {
        this.messages.push(newMessage);
        this.shouldScroll = true;
      }

      // Realtime subscription will also add it, but we check for duplicates in subscribeToMessages
    } catch (error: any) {
      console.error('Error sending message:', error);
      // Restore message text if sending failed
      this.newMessage = messageContent;
      const errorMessage = error?.message || 'Failed to send message. Please try again.';
      const toast = await this.toastController.create({
        message: errorMessage,
        duration: 3000,
        color: 'danger'
      });
      await toast.present();
    }
  }

  async markMessagesAsRead(conversationId: string) {
    if (!this.currentUserId) return;
    try {
      await this.supabaseService.markMessagesAsRead(conversationId, this.currentUserId);
    } catch (error) {
      console.error('Error marking messages as read:', error);
    }
  }

  scrollToBottom() {
    setTimeout(() => {
      if (this.messageContainer?.nativeElement) {
        const element = this.messageContainer.nativeElement;
        element.scrollTop = element.scrollHeight;
      }
    }, 100);
  }

  formatMessageTime(dateString: string): string {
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
        return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      }
    } catch (error) {
      console.error('Error formatting message time:', error);
      return '';
    }
  }

  formatMessageDate(dateString: string): string {
    if (!dateString) return '';
    
    try {
      const messageDate = new Date(dateString);
      
      // Check if date is valid
      if (isNaN(messageDate.getTime())) {
        return '';
      }

      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const messageDay = new Date(messageDate.getFullYear(), messageDate.getMonth(), messageDate.getDate());

      if (messageDay.getTime() === today.getTime()) {
        return 'Today';
      } else if (messageDay.getTime() === today.getTime() - 86400000) {
        return 'Yesterday';
      } else {
        return messageDate.toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        });
      }
    } catch (error) {
      console.error('Error formatting message date:', error);
      return '';
    }
  }

  isMyMessage(message: Message): boolean {
    return message.sender_id === this.currentUserId;
  }

  shouldShowDate(message: Message, previousMessage: Message | null): boolean {
    if (!previousMessage) return true;
    if (!message?.created_at || !previousMessage?.created_at) return true;
    
    try {
      const messageDate = new Date(message.created_at);
      const prevMessageDate = new Date(previousMessage.created_at);
      
      if (isNaN(messageDate.getTime()) || isNaN(prevMessageDate.getTime())) {
        return true;
      }

      const messageDay = new Date(messageDate.getFullYear(), messageDate.getMonth(), messageDate.getDate());
      const prevMessageDay = new Date(prevMessageDate.getFullYear(), prevMessageDate.getMonth(), prevMessageDate.getDate());
      
      return messageDay.getTime() !== prevMessageDay.getTime();
    } catch (error) {
      console.error('Error comparing message dates:', error);
      return true;
    }
  }

  shouldShowAvatar(message: Message, nextMessage: Message | null): boolean {
    if (!nextMessage) return true;
    return message.sender_id !== nextMessage.sender_id || nextMessage.id === undefined;
  }

  shouldShowTime(message: Message, nextMessage: Message | null): boolean {
    if (!nextMessage) return true;
    if (message.sender_id !== nextMessage.sender_id) return true;
    if (!message?.created_at || !nextMessage?.created_at) return true;
    
    try {
      const messageTime = new Date(message.created_at);
      const nextMessageTime = new Date(nextMessage.created_at);
      
      if (isNaN(messageTime.getTime()) || isNaN(nextMessageTime.getTime())) {
        return true;
      }

      const diff = nextMessageTime.getTime() - messageTime.getTime();
      
      return diff > 300000; // 5 minutes
    } catch (error) {
      console.error('Error comparing message times:', error);
      return true;
    }
  }

  getConversationTitle(): string {
    // If other user is admin, show "admin" instead of actual name
    if (this.conversation?.otherUser?.role === 'admin') {
      return 'admin';
    }
    return this.conversation?.otherUser?.name || 'Unknown User';
  }

  getConversationAvatar(): string {
    return this.conversation?.otherUser?.avatar || 'https://i.pravatar.cc/150?img=1';
  }

  /**
   * Format time for the latest message preview
   * Shows "Today, HH:MM AM/PM", "Yesterday, HH:MM AM/PM", or full date
   */
  formatPreviewTime(dateString: string): string {
    if (!dateString) return '';
    
    try {
      const date = new Date(dateString);
      
      if (isNaN(date.getTime())) {
        return '';
      }

      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const messageDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      const timeStr = date.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      });

      if (messageDay.getTime() === today.getTime()) {
        return `Today, ${timeStr}`;
      } else if (messageDay.getTime() === yesterday.getTime()) {
        return `Yesterday, ${timeStr}`;
      } else {
        const dateStr = date.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric',
          year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
        });
        return `${dateStr}, ${timeStr}`;
      }
    } catch (error) {
      console.error('Error formatting preview time:', error);
      return '';
    }
  }

  /**
   * Get display name for a message sender
   * If the sender is an admin, return "admin" instead of their actual name
   */
  getDisplayName(message: Message): string {
    if (this.isAdmin(message)) {
      return 'admin';
    }
    return message.senderName || 'Unknown User';
  }

  /**
   * Check if a message is from an admin user
   */
  isAdmin(message: Message): boolean {
    return message.senderRole === 'admin';
  }


  onKeyPress(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  onImageError(event: any) {
    const target = event.target as HTMLImageElement;
    if (target && !target.src.includes('pravatar.cc')) {
      // Use a consistent placeholder based on user ID
      const userId = this.conversation?.otherUser?.id || 'default';
      target.src = `https://i.pravatar.cc/150?img=${userId.charCodeAt(0) % 70 + 1}`;
    }
  }

  goBack() {
    this.router.navigate(['/messages']);
  }
}
