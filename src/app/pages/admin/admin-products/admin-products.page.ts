import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController, LoadingController, ModalController } from '@ionic/angular';
import { AdminService } from '../../../services/admin.service';
import { AdminActionModalComponent } from '../../../components/admin/admin-action-modal/admin-action-modal.component';

@Component({
  selector: 'app-admin-products',
  templateUrl: './admin-products.page.html',
  styleUrls: ['./admin-products.page.scss'],
  standalone: false,
})
export class AdminProductsPage implements OnInit {
  products: any[] = [];
  filteredProducts: any[] = [];
  isLoading = false;
  searchTerm = '';
  filterStatus: 'all' | 'in-stock' | 'out-of-stock' = 'all';

  constructor(
    private adminService: AdminService,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private modalController: ModalController
  ) {}

  async ngOnInit() {
    await this.loadProducts();
  }

  async loadProducts() {
    this.isLoading = true;
    try {
      this.products = await this.adminService.getAllProductsForManagement();
      this.filterProducts();
    } catch (error) {
      console.error('Error loading products:', error);
      await this.presentToast('Failed to load products', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  filterProducts() {
    this.filteredProducts = this.products.filter(product => {
      const matchesSearch = !this.searchTerm || 
        `${product.name} ${product.description} ${product.vendorName}`
          .toLowerCase().includes(this.searchTerm.toLowerCase());
      
      const matchesStatus = this.filterStatus === 'all' || 
        (this.filterStatus === 'in-stock' && product.instock) ||
        (this.filterStatus === 'out-of-stock' && !product.instock);
      
      return matchesSearch && matchesStatus;
    });
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value;
    this.filterProducts();
  }

  onFilterChange(event: any) {
    this.filterStatus = event.detail.value;
    this.filterProducts();
  }

  async deleteProduct(product: any) {
    const modal = await this.modalController.create({
      component: AdminActionModalComponent,
      componentProps: {
        data: {
          title: 'Delete Product',
          message: `Are you sure you want to delete "${product.name}"? This action cannot be undone.`,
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
        message: 'Deleting product...'
      });
      await loading.present();

      const success = await this.adminService.deleteProduct(product.id);
      await loading.dismiss();

      if (success) {
        await this.presentToast('Product deleted successfully', 'success');
        await this.loadProducts();
      } else {
        await this.presentToast('Failed to delete product', 'danger');
      }
    }
  }

  async toggleProductStatus(product: any) {
    const loading = await this.loadingController.create({
      message: product.instock ? 'Marking as out of stock...' : 'Marking as in stock...'
    });
    await loading.present();

    const success = await this.adminService.updateProductStatus(
      product.id,
      !product.instock
    );

    await loading.dismiss();

    if (success) {
      await this.presentToast('Product status updated', 'success');
      await this.loadProducts();
    } else {
      await this.presentToast('Failed to update product status', 'danger');
    }
  }

  viewProduct(product: any) {
    this.router.navigate(['/product-details'], { queryParams: { id: product.id } });
  }

  formatCurrency(price: number): string {
    return `LSL ${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  async refresh(event?: any) {
    await this.loadProducts();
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
}

