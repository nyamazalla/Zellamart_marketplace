import { Component, OnInit } from '@angular/core';
import { SupabaseService } from '../../services/supabase.service';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'app-cart-chekout',
  templateUrl: './cart-chekout.page.html',
  styleUrls: ['./cart-chekout.page.scss'],
  standalone: false,
})
export class CartChekoutPage implements OnInit {
  product = { name: '',/** user_id: '',*/ description: '', price: null, image_url: '' };
  selectedFile: File | null = null;
  products: any[] = [];

  constructor(private supabaseService: SupabaseService, private alertCtrl: AlertController) {}

  ngOnInit() {
    this.loadProducts();
  }

  onFileSelected(event: any) {
    this.selectedFile = event.target.files[0];
  }

  async submitProduct() {
    if (!this.product.name || !this.selectedFile) {
      this.showAlert('Error', 'Please fill product name and choose an image');
      return;
    }

    const imageUrl = await this.supabaseService.uploadProductImage(this.selectedFile, this.product.name);
    if (imageUrl) {
      this.product.image_url = imageUrl;
      await this.supabaseService.addProduct(this.product, "morkuserid");
      this.showAlert('Success', 'Product saved successfully!');
      this.product = { name: '',/** user_id: '',*/  description: '', price: null, image_url: '' };
      this.selectedFile = null;
      this.loadProducts();
    }
  }

  async loadProducts() {
    this.products = await this.supabaseService.getProducts();
  }

  async showAlert(header: string, message: string) {
    const alert = await this.alertCtrl.create({ header, message, buttons: ['OK'] });
    await alert.present();
  }

  // constructor() { }

  // ngOnInit() {
  // }

}
