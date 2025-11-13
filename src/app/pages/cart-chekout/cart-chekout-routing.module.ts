import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { CartChekoutPage } from './cart-chekout.page';

const routes: Routes = [
  {
    path: '',
    component: CartChekoutPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CartChekoutPageRoutingModule {}
