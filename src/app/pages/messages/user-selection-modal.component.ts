import { Component, Input, OnInit } from '@angular/core';
import { ModalController, LoadingController, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { SupabaseService } from '../../services/supabase.service';

interface User {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
}

@Component({
  selector: 'app-user-selection-modal',
  templateUrl: './user-selection-modal.component.html',
  styleUrls: ['./user-selection-modal.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule]
})
export class UserSelectionModal implements OnInit {
  @Input() currentUserId!: string;
  @Input() supabaseService!: SupabaseService;

  users: User[] = [];
  filteredUsers: User[] = [];
  searchQuery = '';
  isLoading = true;

  constructor(
    private modalController: ModalController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.loadUsers();
  }

  async loadUsers() {
    this.isLoading = true;
    let loader: HTMLIonLoadingElement | null = null;

    try {
      loader = await this.loadingController.create({
        message: 'Loading users...',
        duration: 3000
      });
      await loader.present();

      const data = await this.supabaseService.getAllUsers(this.currentUserId);
      this.users = Array.isArray(data) ? data : [];
      this.filteredUsers = [...this.users];
    } catch (error: any) {
      console.error('Error loading users:', error);
      const toast = await this.toastController.create({
        message: 'Failed to load users',
        duration: 2000,
        color: 'danger'
      });
      await toast.present();
      this.users = [];
      this.filteredUsers = [];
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

  filterUsers() {
    if (!this.searchQuery.trim()) {
      this.filteredUsers = [...this.users];
      return;
    }

    const query = this.searchQuery.toLowerCase().trim();
    this.filteredUsers = this.users.filter(user =>
      user.name.toLowerCase().includes(query) ||
      (user.email && user.email.toLowerCase().includes(query)) ||
      (user.phone && user.phone.includes(query))
    );
  }

  async selectUser(user: User) {
    const loader = await this.loadingController.create({
      message: 'Starting conversation...'
    });
    await loader.present();

    try {
      const conversation = await this.supabaseService.getOrCreateConversation(
        this.currentUserId,
        user.id
      );

      if (conversation) {
        await loader.dismiss();
        await this.modalController.dismiss({ 
          userId: user.id, 
          conversationId: conversation.id 
        });
      } else {
        throw new Error('Failed to create conversation');
      }
    } catch (error: any) {
      await loader.dismiss();
      const toast = await this.toastController.create({
        message: error?.message || 'Failed to start conversation',
        duration: 2000,
        color: 'danger'
      });
      await toast.present();
    }
  }

  dismiss() {
    this.modalController.dismiss();
  }
}

