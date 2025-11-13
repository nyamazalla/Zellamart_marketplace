import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RouterModule, Routes } from '@angular/router';
import { AdminProductsPage } from './admin-products.page';
import { AdminActionModalModule } from '../../../components/admin/admin-action-modal/admin-action-modal.module';

const routes: Routes = [
  {
    path: '',
    component: AdminProductsPage
  }
];

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RouterModule.forChild(routes),
    AdminActionModalModule
  ],
  declarations: [AdminProductsPage]
})
export class AdminProductsPageModule {}

