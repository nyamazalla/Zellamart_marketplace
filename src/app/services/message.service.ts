import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { Message, Conversation, ChatSettings, MessageReaction, TypingIndicator } from '../models/message.model';

@Injectable({
  providedIn: 'root'
})
export class MessageService {
  private conversationsSubject = new BehaviorSubject<Conversation[]>([]);
  private messagesSubject = new BehaviorSubject<{ [conversationId: string]: Message[] }>({});
  private typingIndicatorsSubject = new BehaviorSubject<TypingIndicator[]>([]);
  private unreadCountSubject = new BehaviorSubject<number>(0);

  conversations$ = this.conversationsSubject.asObservable();
  messages$ = this.messagesSubject.asObservable();
  typingIndicators$ = this.typingIndicatorsSubject.asObservable();
  unreadCount$ = this.unreadCountSubject.asObservable();


  private updateUnreadCount() {
    const totalUnread = this.conversationsSubject.value.reduce((sum, conv) => sum + conv.unreadCount, 0);
    this.unreadCountSubject.next(totalUnread);
  }

  getConversations(): Observable<Conversation[]> {
    return this.conversations$;
  }

  getMessages(conversationId: string): Observable<Message[]> {
    return this.messages$.pipe(
      map(messages => messages[conversationId] || [])
    );
  }

  getConversationById(conversationId: string): Observable<Conversation | undefined> {
    return this.conversations$.pipe(
      map(conversations => conversations.find(conv => conv.id === conversationId))
    );
  }

  sendMessage(conversationId: string, content: string, messageType: 'text' | 'image' | 'file' = 'text'): Observable<Message> {
    const newMessage: Message = {
      id: `msg_${Date.now()}`,
      conversationId,
      senderId: 'user1', // Current user
      senderName: 'Bernard Doe',
      senderAvatar: 'https://i.pravatar.cc/150?img=12',
      receiverId: 'vendor1', // This would be dynamic
      receiverName: 'TechStore Pro',
      content,
      messageType,
      timestamp: new Date(),
      isRead: false,
      isEdited: false
    };

    // Update messages
    const currentMessages = this.messagesSubject.value;
    const conversationMessages = currentMessages[conversationId] || [];
    currentMessages[conversationId] = [...conversationMessages, newMessage];
    this.messagesSubject.next(currentMessages);

    // Update conversation
    const conversations = this.conversationsSubject.value;
    const conversationIndex = conversations.findIndex(conv => conv.id === conversationId);
    if (conversationIndex > -1) {
      conversations[conversationIndex].lastMessage = newMessage;
      conversations[conversationIndex].updatedAt = new Date();
      this.conversationsSubject.next(conversations);
    }

    return of(newMessage);
  }

  markAsRead(conversationId: string, messageId: string): Observable<boolean> {
    const messages = this.messagesSubject.value;
    const conversationMessages = messages[conversationId];
    if (conversationMessages) {
      const messageIndex = conversationMessages.findIndex(msg => msg.id === messageId);
      if (messageIndex > -1) {
        conversationMessages[messageIndex].isRead = true;
        this.messagesSubject.next(messages);
      }
    }

    // Update unread count
    const conversations = this.conversationsSubject.value;
    const conversationIndex = conversations.findIndex(conv => conv.id === conversationId);
    if (conversationIndex > -1) {
      conversations[conversationIndex].unreadCount = Math.max(0, conversations[conversationIndex].unreadCount - 1);
      this.conversationsSubject.next(conversations);
      this.updateUnreadCount();
    }

    return of(true);
  }

  createConversation(participantIds: string[], type: 'direct' | 'group' = 'direct'): Observable<Conversation> {
    const newConversation: Conversation = {
      id: `conv_${Date.now()}`,
      participants: participantIds.map(id => ({
        userId: id,
        userName: 'User',
        role: 'user',
        joinedAt: new Date(),
        isOnline: false,
        isTyping: false
      })),
      unreadCount: 0,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      conversationType: type,
      isArchived: false,
      isMuted: false,
      isPinned: false
    };

    const conversations = this.conversationsSubject.value;
    this.conversationsSubject.next([...conversations, newConversation]);

    return of(newConversation);
  }

  archiveConversation(conversationId: string): Observable<boolean> {
    const conversations = this.conversationsSubject.value;
    const conversationIndex = conversations.findIndex(conv => conv.id === conversationId);
    if (conversationIndex > -1) {
      conversations[conversationIndex].isArchived = true;
      this.conversationsSubject.next(conversations);
      return of(true);
    }
    return of(false);
  }

  muteConversation(conversationId: string): Observable<boolean> {
    const conversations = this.conversationsSubject.value;
    const conversationIndex = conversations.findIndex(conv => conv.id === conversationId);
    if (conversationIndex > -1) {
      conversations[conversationIndex].isMuted = !conversations[conversationIndex].isMuted;
      this.conversationsSubject.next(conversations);
      return of(true);
    }
    return of(false);
  }

  pinConversation(conversationId: string): Observable<boolean> {
    const conversations = this.conversationsSubject.value;
    const conversationIndex = conversations.findIndex(conv => conv.id === conversationId);
    if (conversationIndex > -1) {
      conversations[conversationIndex].isPinned = !conversations[conversationIndex].isPinned;
      this.conversationsSubject.next(conversations);
      return of(true);
    }
    return of(false);
  }

  deleteMessage(conversationId: string, messageId: string): Observable<boolean> {
    const messages = this.messagesSubject.value;
    const conversationMessages = messages[conversationId];
    if (conversationMessages) {
      const filteredMessages = conversationMessages.filter(msg => msg.id !== messageId);
      messages[conversationId] = filteredMessages;
      this.messagesSubject.next(messages);
      return of(true);
    }
    return of(false);
  }

  editMessage(conversationId: string, messageId: string, newContent: string): Observable<boolean> {
    const messages = this.messagesSubject.value;
    const conversationMessages = messages[conversationId];
    if (conversationMessages) {
      const messageIndex = conversationMessages.findIndex(msg => msg.id === messageId);
      if (messageIndex > -1) {
        conversationMessages[messageIndex].content = newContent;
        conversationMessages[messageIndex].isEdited = true;
        conversationMessages[messageIndex].editedAt = new Date();
        this.messagesSubject.next(messages);
        return of(true);
      }
    }
    return of(false);
  }

  setTyping(conversationId: string, isTyping: boolean): Observable<boolean> {
    // In a real app, this would send to server
    console.log(`User is ${isTyping ? 'typing' : 'not typing'} in conversation ${conversationId}`);
    return of(true);
  }

  getUnreadCount(): Observable<number> {
    return this.unreadCount$;
  }

  searchMessages(query: string): Observable<Message[]> {
    const allMessages = Object.values(this.messagesSubject.value).reduce((acc, messages) => acc.concat(messages), []);
    const filteredMessages = allMessages.filter((msg: Message) => 
      msg.content.toLowerCase().includes(query.toLowerCase())
    );
    return of(filteredMessages);
  }

  getChatSettings(): Observable<ChatSettings> {
    const settings: ChatSettings = {
      userId: 'user1',
      allowMessages: true,
      allowGroupInvites: true,
      allowVendorMessages: true,
      showOnlineStatus: true,
      showReadReceipts: true,
      messageNotifications: true,
      soundNotifications: true,
      vibrationNotifications: true,
      language: 'en',
      timezone: 'Africa/Maseru'
    };
    return of(settings);
  }

  updateChatSettings(settings: Partial<ChatSettings>): Observable<boolean> {
    // In a real app, this would save to server
    console.log('Chat settings updated:', settings);
    return of(true);
  }
}

// Import map operator
import { map } from 'rxjs/operators';
