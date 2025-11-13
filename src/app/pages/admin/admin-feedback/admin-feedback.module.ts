import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RouterModule, Routes } from '@angular/router';
import { AdminFeedbackPage } from './admin-feedback.page';
import { AdminActionModalModule } from '../../../components/admin/admin-action-modal/admin-action-modal.module';

const routes: Routes = [
  {
    path: '',
    component: AdminFeedbackPage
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
  declarations: [AdminFeedbackPage]
})
export class AdminFeedbackPageModule {}

