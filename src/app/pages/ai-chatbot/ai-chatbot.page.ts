import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AIChatbotService, ChatMessage } from '../../services/ai-chatbot.service';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-ai-chatbot',
  templateUrl: './ai-chatbot.page.html',
  styleUrls: ['./ai-chatbot.page.scss'],
  standalone: false,
})
export class AIChatbotPage implements OnInit, OnDestroy {
  @ViewChild('messageContainer', { static: false }) messageContainer!: ElementRef;
  
  messages: ChatMessage[] = [];
  newMessage = '';
  isLoading = false;
  private subscriptions: Subscription[] = [];

  constructor(
    private chatbotService: AIChatbotService,
    private productService: ProductService,
    private router: Router
  ) { }

  ngOnInit() {
    this.subscriptions.push(
      this.chatbotService.messages$.subscribe(messages => {
        this.messages = messages;
        setTimeout(() => this.scrollToBottom(), 100);
      })
    );
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  async sendMessage() {
    if (!this.newMessage.trim()) return;

    const message = this.newMessage.trim();
    this.newMessage = '';

    try {
      // Get context from product service
      const context = {
        categories: ['Electronics', 'Fashion', 'Food', 'Vehicles', 'Home', 'Toys'],
      };

      await this.chatbotService.sendMessage(message, context);
    } catch (error) {
      console.error('Error sending message:', error);
    }
  }

  onKeyPress(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  clearChat() {
    this.chatbotService.clearChat();
  }

  scrollToBottom() {
    try {
      if (this.messageContainer) {
        this.messageContainer.nativeElement.scrollTop = this.messageContainer.nativeElement.scrollHeight;
      }
    } catch (error) {
      console.error('Error scrolling:', error);
    }
  }

  formatMessageTime(date: Date): string {
    return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  isMyMessage(message: ChatMessage): boolean {
    return message.role === 'user';
  }

  goToProducts() {
    this.router.navigate(['/all-products']);
  }

  sendSuggestion(suggestion: string) {
    this.newMessage = suggestion;
    this.sendMessage();
  }

  formatMessage(content: string): string {
    // Convert markdown-style bold to HTML
    return content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  }
}

