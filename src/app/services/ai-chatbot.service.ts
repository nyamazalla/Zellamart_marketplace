import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
}

export interface ChatContext {
  products?: any[];
  categories?: string[];
  recentSearches?: string[];
  userPreferences?: any;
}

@Injectable({
  providedIn: 'root'
})
export class AIChatbotService {
  private messagesSubject = new BehaviorSubject<ChatMessage[]>([]);
  public messages$ = this.messagesSubject.asObservable();
  
  private chatHistory: ChatMessage[] = [];
  
  // Context-aware system prompt for marketplace
  private systemPrompt = `You are ZellaMart AI, a helpful shopping assistant for an online marketplace in Lesotho. Your role is to:
  1. Help customers find products they're looking for
  2. Provide product recommendations based on their needs
  3. Answer questions about products, sellers, and shopping
  4. Help with general marketplace navigation and features
  5. Be friendly, helpful, and knowledgeable
   
   Always respond in a conversational, helpful manner. Keep responses concise and actionable.`;

  constructor() {
    this.initializeChat();
  }

  private initializeChat() {
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      role: 'assistant',
      content: '👋 Hi! I\'m ZellaMart AI. I can help you find products, get recommendations, and answer questions about shopping. What can I help you with today?',
      timestamp: new Date()
    };
    
    this.chatHistory = [welcomeMessage];
    this.messagesSubject.next([...this.chatHistory]);
  }

  addMessage(content: string, role: 'user' | 'assistant' = 'user'): ChatMessage {
    const message: ChatMessage = {
      id: this.generateId(),
      role,
      content,
      timestamp: new Date()
    };
    
    this.chatHistory.push(message);
    this.messagesSubject.next([...this.chatHistory]);
    
    return message;
  }

  async sendMessage(userMessage: string, context?: ChatContext): Promise<void> {
    this.addMessage(userMessage, 'user');
    
    const loadingMessage: ChatMessage = {
      id: this.generateId(),
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true
    };
    this.chatHistory.push(loadingMessage);
    this.messagesSubject.next([...this.chatHistory]);

    try {
      const aiResponse = await this.getAIResponse(userMessage, context);
      this.chatHistory.pop();
      this.addMessage(aiResponse, 'assistant');
    } catch (error) {
      console.error('Error getting AI response:', error);
      this.chatHistory.pop();
      this.addMessage('I apologize, but I\'m having trouble processing your request right now. Please try again in a moment.', 'assistant');
    }
  }

  private async getAIResponse(userMessage: string, context?: ChatContext): Promise<string> {
    await this.delay(1000);
    const lowerMessage = userMessage.toLowerCase();
    
    if (lowerMessage.includes('electronics') || lowerMessage.includes('phone') || lowerMessage.includes('laptop')) {
      return this.getProductRecommendation('Electronics', context);
    }
    if (lowerMessage.includes('fashion') || lowerMessage.includes('clothes') || lowerMessage.includes('wear')) {
      return this.getProductRecommendation('Fashion', context);
    }
    if (lowerMessage.includes('food')) {
      return this.getProductRecommendation('Food', context);
    }
    if (lowerMessage.includes('vehicle') || lowerMessage.includes('car')) {
      return this.getProductRecommendation('Vehicles', context);
    }
    if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('hey')) {
      return 'Hello! 👋 I\'m here to help you shop on ZellaMart. What are you looking for today?';
    }
    if (lowerMessage.includes('help') || lowerMessage.includes('what can you do')) {
      return `I can help you with:
🧍 **Finding Products** - Tell me what you're looking for
💡 **Recommendations** - Get product suggestions
❓ **Questions** - Ask about products, sellers, or features
📱 **Navigation** - Help you use ZellaMart

What would you like help with?`;
    }
    if (lowerMessage.includes('cart') || lowerMessage.includes('buy')) {
      return 'To add items to your cart, browse products and click the "Add to Cart" button. You can review your cart anytime from the cart icon in the header.';
    }
    if (lowerMessage.includes('payment') || lowerMessage.includes('pay')) {
      return 'ZellaMart supports multiple payment methods including mobile money, bank transfer, and cash on delivery.';
    }
    if (lowerMessage.includes('delivery') || lowerMessage.includes('shipping')) {
      return 'Delivery options depend on the vendor. Check individual product pages for delivery information.';
    }
    if (lowerMessage.includes('vendor') || lowerMessage.includes('seller')) {
      return 'You can browse all vendors from the Vendors page. Each vendor has their own storefront with their products.';
    }
    if (lowerMessage.includes('search') || lowerMessage.includes('find')) {
      return 'To find products, you can use the search bar at the top of the page, browse by category, or simply tell me what you\'re looking for!';
    }
    if (lowerMessage.includes('price') || lowerMessage.includes('cost') || lowerMessage.includes('how much')) {
      return 'Product prices are displayed on each product card. Prices are in Lesotho Loti (LSL).';
    }
    if (lowerMessage.includes('thank')) {
      return 'You\'re welcome! Happy shopping on ZellaMart! 🛍️';
    }
    return `I'd be happy to help you with that! On ZellaMart, you can browse products by category, search for items, view vendor profiles, and add items to your cart. What are you looking for?`;
  }

  private getProductRecommendation(category: string, context?: ChatContext): string {
    const recommendations: { [key: string]: string } = {
      'Electronics': 'Check out our Electronics category for smartphones, laptops, headphones, and more!',
      'Fashion': 'Browse our Fashion section for clothing, shoes, and accessories.',
      'Food': 'Explore our Food category for local and imported products.',
      'Vehicles': 'Find cars, motorcycles, and other vehicles in our Vehicles section.',
      'Home': 'Discover furniture and home decor in our Home & Garden category.',
      'Toys': 'Check out our Toys section for kids and gaming enthusiasts.',
      'Other': 'We have a variety of products. Let me know what you\'re looking for!'
    };
    return recommendations[category] || recommendations['Other'];
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  clearChat() {
    this.initializeChat();
  }

  getMessages(): ChatMessage[] {
    return [...this.chatHistory];
  }
}

