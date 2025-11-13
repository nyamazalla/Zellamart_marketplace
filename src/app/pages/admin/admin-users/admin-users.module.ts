import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RouterModule, Routes } from '@angular/router';
import { AdminUsersPage } from './admin-users.page';
import { AdminActionModalModule } from '../../../components/admin/admin-action-modal/admin-action-modal.module';

const routes: Routes = [
  {
    path: '',
    component: AdminUsersPage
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
  declarations: [AdminUsersPage]
})
export class AdminUsersPageModule {}

