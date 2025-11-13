import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { PaymentConfirmationModalComponent } from './payment-confirmation-modal.component';

@NgModule({
  declarations: [PaymentConfirmationModalComponent],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule
  ],
  exports: [PaymentConfirmationModalComponent]
})
export class PaymentConfirmationModalModule { }

