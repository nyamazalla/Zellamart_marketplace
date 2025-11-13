import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RouterModule, Routes } from '@angular/router';
import { AdminVendorsPage } from './admin-vendors.page';
import { AdminActionModalModule } from '../../../components/admin/admin-action-modal/admin-action-modal.module';
import { UserManagementModalModule } from '../../../components/admin/user-management-modal/user-management-modal.module';

const routes: Routes = [
  {
    path: '',
    component: AdminVendorsPage
  }
];

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RouterModule.forChild(routes),
    AdminActionModalModule,
    UserManagementModalModule
  ],
  declarations: [AdminVendorsPage]
})
export class AdminVendorsPageModule {}

