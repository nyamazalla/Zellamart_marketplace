import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController, ModalController } from '@ionic/angular';
import { AdminService } from '../../../services/admin.service';
import { AdminActionModalComponent, AdminActionModalData } from '../../../components/admin/admin-action-modal/admin-action-modal.component';

@Component({
  selector: 'app-admin-feedback',
  templateUrl: './admin-feedback.page.html',
  styleUrls: ['./admin-feedback.page.scss'],
  standalone: false,
})
export class AdminFeedbackPage implements OnInit {
  reviews: any[] = [];
  filteredReviews: any[] = [];
  isLoading = false;
  searchTerm = '';
  filterRating: 'all' | '1' | '2' | '3' | '4' | '5' = 'all';
  sortBy: 'newest' | 'oldest' | 'rating-high' | 'rating-low' = 'newest';

  constructor(
    private adminService: AdminService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private modalController: ModalController
  ) {}

  async ngOnInit() {
    await this.loadReviews();
  }

  async loadReviews() {
    this.isLoading = true;
    try {
      this.reviews = await this.adminService.getAllReviewsForModeration();
      this.applyFilters();
    } catch (error) {
      console.error('Error loading reviews:', error);
      await this.presentToast('Failed to load reviews', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  applyFilters() {
    let filtered = [...this.reviews];

    // Search filter
    if (this.searchTerm) {
      filtered = filtered.filter(review =>
        review.userName?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        review.productName?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        review.comment?.toLowerCase().includes(this.searchTerm.toLowerCase())
      );
    }

    // Rating filter
    if (this.filterRating !== 'all') {
      filtered = filtered.filter(review => review.rating === parseInt(this.filterRating));
    }

    // Sort
    filtered.sort((a, b) => {
      switch (this.sortBy) {
        case 'newest':
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case 'oldest':
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case 'rating-high':
          return b.rating - a.rating;
        case 'rating-low':
          return a.rating - b.rating;
        default:
          return 0;
      }
    });

    this.filteredReviews = filtered;
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value;
    this.applyFilters();
  }

  onFilterChange() {
    this.applyFilters();
  }

  async deleteReview(review: any) {
    const modal = await this.modalController.create({
      component: AdminActionModalComponent,
      componentProps: {
        data: {
          title: 'Delete Review',
          message: `Are you sure you want to delete this review by ${review.userName}?`,
          type: 'delete',
          showReasonField: true,
          reasonPlaceholder: 'Reason for deletion (optional)'
        }
      }
    });

    await modal.present();
    const { data } = await modal.onWillDismiss();

    if (data?.confirmed) {
      const loading = await this.loadingController.create({
        message: 'Deleting review...'
      });
      await loading.present();

      const success = await this.adminService.deleteReview(review.id);
      await loading.dismiss();

      if (success) {
        await this.presentToast('Review deleted successfully', 'success');
        await this.loadReviews();
      } else {
        await this.presentToast('Failed to delete review', 'danger');
      }
    }
  }

  getRatingStars(rating: number): string[] {
    return Array(5).fill('star').map((_, i) => i < rating ? 'star' : 'star-outline');
  }

  getRatingColor(rating: number): string {
    if (rating >= 4) return 'success';
    if (rating >= 3) return 'warning';
    return 'danger';
  }

  formatDate(date: string | Date): string {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async refresh(event?: any) {
    await this.loadReviews();
    if (event) {
      event.target.complete();
    }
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

  getPositiveReviewsCount(): number {
    return this.reviews.filter(review => review.rating >= 4).length;
  }

  getNegativeReviewsCount(): number {
    return this.reviews.filter(review => review.rating <= 2).length;
  }

  clearFilters() {
    this.searchTerm = '';
    this.filterRating = 'all';
    this.sortBy = 'newest';
    this.applyFilters();
  }
}

