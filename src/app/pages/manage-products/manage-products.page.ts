import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastController, LoadingController, AlertController } from '@ionic/angular';
import { SupabaseService } from '../../services/supabase.service';
import { Product } from '../../models/product.model';

interface CustomField {
  name: string;
  value: string;
}

interface SelectedImage {
  file: File;
  url: string;
}

@Component({
  selector: 'app-manage-products',
  templateUrl: './manage-products.page.html',
  styleUrls: ['./manage-products.page.scss'],
  standalone: false,
})
export class ManageProductsPage implements OnInit {
  productForm: FormGroup;
  products: Product[] = [];
  isEditing: boolean = false;
  editingProductId: string | null = null;
  searchQuery: string = '';
  activeSegment: 'add' | 'view' = 'add';
  viewMode: 'grid' | 'list' = 'grid';
  customFields: CustomField[] = [];
  selectedImages: SelectedImage[] = [];
  currentUser: any = null;

  constructor(
    private fb: FormBuilder, 
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private alertController: AlertController,
    private supabaseService: SupabaseService
  ) {
    this.productForm = this.fb.group({
      brand: [''],
      name: ['', Validators.required],
      category: ['', Validators.required],
      description: ['', Validators.required],
      price: [0, [Validators.required, Validators.min(0)]],
      originalprice: [0, Validators.min(0)],
      quantity: [1, [Validators.required, Validators.min(1)]],
      quality: ['', Validators.required],
      colors: [[]],
      sizes: [[]],
      sizeGuide: [''],
      delivers: ['false'],
      deliveryAmount: [0, Validators.min(0)],
      deliveryTime: [''],
      customfields: [{}]
    });
  }

  ngOnInit() {
    this.loadCurrentUser();
    this.loadProducts();
  }

  async loadCurrentUser() {
    const stored = localStorage.getItem('zellamart_user');
    if (stored) {
      this.currentUser = JSON.parse(stored);
    }
    // Fallback to userData if zellamart_user doesn't exist
    if (!this.currentUser) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        this.currentUser = JSON.parse(userData);
      }
    }
  }

  resetForm() {
    this.productForm.reset();
    this.customFields = [];
    this.selectedImages = [];
    this.isEditing = false;
    this.editingProductId = null;
  }

  editProduct(product: Product) {
    this.isEditing = true;
    this.editingProductId = product.id;
    
    // Populate form with product data
    this.productForm.patchValue({
      brand: product.brand || '',
      name: product.name,
      category: product.category,
      description: product.description,
      price: product.price,
      originalprice: product.originalPrice || 0,
      quantity: product.quantity,
      quality: product.quality,
      colors: product.colors || [],
      sizes: product.sizes || [],
      sizeGuide: product.sizeGuide || '',
      delivers: product.deliveryOptions?.delivers ? 'true' : 'false',
      deliveryAmount: product.deliveryOptions?.deliveryAmount || 0,
      deliveryTime: product.deliveryOptions?.deliveryTime || ''
    });

    // Populate custom fields
    this.customFields = [];
    if (product.customFields) {
      Object.entries(product.customFields).forEach(([key, value]) => {
        this.customFields.push({ name: key, value: value });
      });
    }

    // Set selected images (for display only, not editable)
    this.selectedImages = product.images.map((url, index) => ({
      file: new File([], `image${index}`),
      url: url
    }));

    this.activeSegment = 'add';
  }


  filteredProducts() {
    return this.products.filter(p =>
      p.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(this.searchQuery.toLowerCase())
    );
  }

  onFileSelected(event: any) {
    const files = Array.from(event.target.files) as File[];
    const maxFiles = 5;
    const maxFileSize = 5 * 1024 * 1024; // 5MB
    
    if (files.length > maxFiles) {
      this.showToast(`Maximum ${maxFiles} images allowed`, 'warning');
      return;
    }

    files.forEach(file => {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        this.showToast(`${file.name} is not a valid image file`, 'warning');
        return;
      }
      
      // Validate file size
      if (file.size > maxFileSize) {
        this.showToast(`${file.name} is too large. Maximum size is 5MB`, 'warning');
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        this.selectedImages.push({
          file: file,
          url: reader.result as string
        });
      };
      reader.onerror = () => {
        this.showToast(`Failed to read ${file.name}`, 'danger');
      };
      reader.readAsDataURL(file);
    });
    
    // Clear the input
    event.target.value = '';
  }

  removeImage(index: number) {
    this.selectedImages.splice(index, 1);
  }

  addCustomField() {
    this.customFields.push({ name: '', value: '' });
  }

  removeCustomField(index: number) {
    this.customFields.splice(index, 1);
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      duration: 2000,
      position: 'bottom',
      color
    });
    await toast.present();
  }

  goToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  ///////////////////////////////////////UPDATED SUPABASE BELOW///////////////////////////////////////////////////  
  
  async loadProducts() {
    if (!this.currentUser) return;
    console.log("Logged in as ", this.currentUser.email || this.currentUser);
    try {
      const rawProducts = await this.supabaseService.getUserProducts(this.currentUser.uid);
      
      // Map database fields to Product model
      this.products = rawProducts.map((p: any) => ({
        id: String(p.id),
        vendorId: p.vendorid || '',
        vendorName: '',
        vendorEmail: '',
        vendorRating: 0,
        name: p.name || '',
        description: p.description || '',
        price: Number(p.price) || 0,
        originalPrice: Number(p.originalprice) || 0,
        brand: p.brand || '',
        category: p.category || '',
        colors: p.colors || [],
        sizes: p.sizes || [],
        sizeGuide: p.sizeguide || '',
        quality: p.quality || 'new' as 'new' | 'preowned' | 'old',
        quantity: Number(p.quantity) || 0,
        images: p.images || [],
        thumbnail: p.thumbnail || (p.images?.[0] || 'assets/images/placeholder-product.svg'),
        inStock: p.instock ?? true,
        deliveryOptions: {
          delivers: p.delivers ?? false,
          deliveryAmount: Number(p.deliveryamount) || 0,
          deliveryTime: p.deliverytime || ''
        },
        customFields: p.customfields || {},
        createdAt: new Date(p.createdAt || Date.now()),
        updatedAt: new Date(p.updatedAt || Date.now()),
        // Default values for Product interface
        rating: 0,
        reviewCount: 0,
        stock: Number(p.quantity) || 0,
        sku: '',
        status: 'active',
        discount: 0
      }));
      
      console.log('Loaded products:', this.products);
    } catch (error) {
      console.error('Error loading products:', error);
      this.showToast('Error loading products', 'danger');
    }
  }
  
  async submitProduct() {
    if (this.productForm.invalid) {
      this.showToast('Please fill all required fields', 'warning');
      return;
    }

    // Check if we have images (either new or existing)
    const hasNewImages = this.selectedImages.some(img => img.file.size > 0);
    const hasExistingImages = this.selectedImages.some(img => img.file.size === 0 && img.url);
    
    if (!hasNewImages && !hasExistingImages) {
      this.showToast('Please add at least one image', 'warning');
      return;
    }
  
    const loading = await this.loadingController.create({ message: this.isEditing ? 'Updating...' : 'Uploading...' });
    await loading.present();
  
    try {
      const formData = this.productForm.value;
  
      // Upload only new images (files with size > 0)
      const newImageFiles = this.selectedImages.filter(i => i.file.size > 0).map(i => i.file);
      let imageUrls: string[] = [];
      
      if (newImageFiles.length > 0) {
        imageUrls = await this.supabaseService.uploadMultipleImages(newImageFiles, formData.name);
      }
      
      // When editing, combine new images with existing ones
      if (this.isEditing) {
        const existingImageUrls = this.selectedImages
          .filter(img => img.file.size === 0 && img.url)
          .map(img => img.url);
        imageUrls = [...existingImageUrls, ...imageUrls];
      }

  
      // Map form field names to database column names
      const { sizeGuide, deliveryAmount, deliveryTime, ...restFormData } = formData;
      
      const productData = {
        ...restFormData,
        sizeguide: sizeGuide || '', // Map camelCase to lowercase for database
        deliveryamount: deliveryAmount || 0, // Map camelCase to lowercase for database
        deliverytime: deliveryTime || '', // Map camelCase to lowercase for database
        images: imageUrls,
        thumbnail: imageUrls[0],
        // name: this.currentUser?.firstName + ' ' + this.currentUser?.lastName,
        vendorid: this.currentUser?.id,
        instock: formData.quantity > 0,
        customfields: this.customFields.reduce((acc, field) => {
          if (field.name && field.value) acc[field.name] = field.value;
          return acc;
        }, {} as any),

      };
  
      // Generate a fake UID if not available
      const generateFakeUID = () => {
        return 'aa036cba-5369-4bb3-9d3e-75ac24def60c'.replace(/[xy]/g, function(c) {
          const r = Math.random() * 16 | 0;
          const v = c === 'x' ? r : (r & 0x3 | 0x8);
          return v.toString(16);
        });
      };

      if (this.isEditing) {
        await this.supabaseService.updateProduct(this.editingProductId!, productData);
        this.showToast('Product updated successfully', 'success');
      } else {
        const userId = this.currentUser?.uid || generateFakeUID();
        await this.supabaseService.addProduct(productData, userId);
        this.showToast('Product added successfully', 'success');
      }
  
      this.resetForm();
      await this.loadProducts();
    } catch (error: any) {
      console.error('Error submitting product:', error);
      this.showToast(error.message || 'Error submitting product', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  async confirmDeleteProduct(productId: string, images: string[]) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: 'Are you sure you want to delete this product?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
        },
        {
          text: 'Delete',
          handler: async () => {
            const loading = await this.loadingController.create({
              message: 'Deleting product...',
              spinner: 'circles'
            });
            await loading.present();
  
            const success = await this.supabaseService.deleteProduct(productId, images);
  
            await loading.dismiss();
  
            if (success) {
              this.showToast('Product deleted successfully!', 'success');
              await this.loadProducts();
            } else {
              this.showToast('Failed to delete product', 'danger');
            }
          }
        }
      ]
    });
  
    await alert.present();
  }
  
}
