import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { UserManagementModalComponent } from './user-management-modal.component';

@NgModule({
  declarations: [UserManagementModalComponent],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule
  ],
  exports: [UserManagementModalComponent]
})
export class UserManagementModalModule { }

