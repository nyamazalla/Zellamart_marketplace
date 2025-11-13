import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { OrdersForBuyerPageRoutingModule } from './orders-for-buyer-routing.module';

import { OrdersForBuyerPage } from './orders-for-buyer.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    OrdersForBuyerPageRoutingModule
  ],
  declarations: [OrdersForBuyerPage]
})
export class OrdersForBuyerPageModule {}

