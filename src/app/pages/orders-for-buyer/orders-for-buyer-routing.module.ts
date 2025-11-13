import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { OrdersForBuyerPage } from './orders-for-buyer.page';

const routes: Routes = [
  {
    path: '',
    component: OrdersForBuyerPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class OrdersForBuyerPageRoutingModule {}

