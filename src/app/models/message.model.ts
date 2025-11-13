export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar?: string;
  content: string;
  messageType: 'text' | 'image' | 'file' | 'product' | 'order' | 'payment';
  timestamp: Date;
  isRead: boolean;
  isEdited: boolean;
  editedAt?: Date;
  replyTo?: string; // Message ID being replied to
  attachments?: MessageAttachment[];
  metadata?: MessageMetadata;
}

export interface MessageAttachment {
  id: string;
  type: 'image' | 'file' | 'product' | 'order';
  name: string;
  url: string;
  size?: number;
  mimeType?: string;
  thumbnailUrl?: string;
}

export interface MessageMetadata {
  productId?: string;
  productName?: string;
  productImage?: string;
  productPrice?: number;
  orderId?: string;
  orderNumber?: string;
  orderTotal?: number;
  paymentAmount?: number;
  paymentMethod?: string;
  location?: {
    lat: number;
    lng: number;
    address: string;
  };
}

export interface Conversation {
  id: string;
  participants: ConversationParticipant[];
  lastMessage?: Message;
  unreadCount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  conversationType: 'direct' | 'group' | 'support';
  title?: string;
  description?: string;
  avatar?: string;
  isArchived: boolean;
  isMuted: boolean;
  isPinned: boolean;
}

export interface ConversationParticipant {
  userId: string;
  userName: string;
  userAvatar?: string;
  role: 'user' | 'vendor' | 'admin' | 'support';
  joinedAt: Date;
  lastSeen?: Date;
  isOnline: boolean;
  isTyping: boolean;
}

export interface ChatSettings {
  userId: string;
  allowMessages: boolean;
  allowGroupInvites: boolean;
  allowVendorMessages: boolean;
  showOnlineStatus: boolean;
  showReadReceipts: boolean;
  messageNotifications: boolean;
  soundNotifications: boolean;
  vibrationNotifications: boolean;
  language: string;
  timezone: string;
}

export interface MessageReaction {
  id: string;
  messageId: string;
  userId: string;
  userName: string;
  emoji: string;
  timestamp: Date;
}

export interface TypingIndicator {
  conversationId: string;
  userId: string;
  userName: string;
  timestamp: Date;
}
