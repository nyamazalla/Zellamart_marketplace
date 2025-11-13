import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { CartChekoutPageRoutingModule } from './cart-chekout-routing.module';

import { CartChekoutPage } from './cart-chekout.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    CartChekoutPageRoutingModule
  ],
  declarations: [CartChekoutPage]
})
export class CartChekoutPageModule {}
