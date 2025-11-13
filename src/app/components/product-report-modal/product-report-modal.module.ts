import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ProductReportModalComponent } from './product-report-modal.component';

@NgModule({
  declarations: [ProductReportModalComponent],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule
  ],
  exports: [ProductReportModalComponent]
})
export class ProductReportModalModule { }
