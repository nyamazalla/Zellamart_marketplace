import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { AllVendorsPage } from './all-vendors.page';

const routes: Routes = [
  {
    path: '',
    component: AllVendorsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AllVendorsPageRoutingModule {}
