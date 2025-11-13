import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController } from '@ionic/angular';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../services/supabase.service';

@Component({
  selector: 'app-feedback',
  templateUrl: './feedback.page.html',
  styleUrls: ['./feedback.page.scss'],
  standalone: false,
})
export class FeedbackPage implements OnInit {
  feedbackForm: FormGroup;
  isLoading = false;
  currentUserId: string | null = null;

  categories = [
    { value: 'suggestion', label: 'Suggestion', icon: 'bulb-outline', color: 'primary' },
    { value: 'bug', label: 'Bug Report', icon: 'bug-outline', color: 'danger' },
    { value: 'complaint', label: 'Complaint', icon: 'alert-circle-outline', color: 'warning' },
    { value: 'other', label: 'Other', icon: 'ellipsis-horizontal-outline', color: 'medium' }
  ];

  constructor(
    private formBuilder: FormBuilder,
    private supabaseService: SupabaseService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController
  ) {
    this.feedbackForm = this.formBuilder.group({
      category: ['suggestion', Validators.required],
      message: ['', [Validators.required, Validators.minLength(10)]]
    });
  }

  ngOnInit() {
    this.loadCurrentUser();
  }

  private loadCurrentUser() {
    try {
      const savedUser = localStorage.getItem('zellamart_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        this.currentUserId = parsed.uid || parsed.id || null;
        
        // If user is not logged in, redirect to login
        if (!this.currentUserId) {
          this.router.navigate(['/login']);
        }
      } else {
        // If no user found, redirect to login
        this.router.navigate(['/login']);
      }
    } catch (_) {
      this.currentUserId = null;
      this.router.navigate(['/login']);
    }
  }

  async onSubmit() {
    if (this.feedbackForm.invalid) {
      await this.showToast('Please fill in all required fields correctly.', 'warning');
      return;
    }

    if (!this.currentUserId) {
      await this.showToast('Please log in to submit feedback.', 'warning');
      this.router.navigate(['/login']);
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Submitting feedback...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formValue = this.feedbackForm.value;
      const success = await this.supabaseService.submitFeedback(
        this.currentUserId,
        formValue.category,
        formValue.message.trim()
      );

      await loading.dismiss();

      if (success) {
        await this.showToast('Thank you for your feedback! We appreciate your input.', 'success');
        // Reset form after successful submission
        this.feedbackForm.reset({
          category: 'suggestion',
          message: ''
        });
        // Navigate back after a short delay
        setTimeout(() => {
          this.router.navigate(['/dashboard']);
        }, 1500);
      } else {
        await this.showToast('Failed to submit feedback. Please try again.', 'danger');
      }
    } catch (error) {
      await loading.dismiss();
      console.error('Error submitting feedback:', error);
      await this.showToast('An error occurred. Please try again later.', 'danger');
    }
  }

  getCategoryIcon(category: string): string {
    const cat = this.categories.find(c => c.value === category);
    return cat?.icon || 'help-outline';
  }

  getCategoryColor(category: string): string {
    const cat = this.categories.find(c => c.value === category);
    return cat?.color || 'medium';
  }

  getSelectedCategoryLabel(): string {
    const selectedCategory = this.feedbackForm.get('category')?.value;
    if (!selectedCategory) return '';
    const cat = this.categories.find(c => c.value === selectedCategory);
    return cat?.label || '';
  }

  getSelectedCategory(): string | null {
    return this.feedbackForm.get('category')?.value || null;
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  goBack() {
    this.router.navigate(['/dashboard']);
  }
}
