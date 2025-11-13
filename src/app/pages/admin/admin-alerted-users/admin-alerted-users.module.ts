import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RouterModule, Routes } from '@angular/router';
import { AdminAlertedUsersPage } from './admin-alerted-users.page';

const routes: Routes = [
  {
    path: '',
    component: AdminAlertedUsersPage
  }
];

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RouterModule.forChild(routes)
  ],
  declarations: [AdminAlertedUsersPage]
})
export class AdminAlertedUsersPageModule {}
