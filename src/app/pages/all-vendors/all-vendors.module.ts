import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { AllVendorsPageRoutingModule } from './all-vendors-routing.module';

import { AllVendorsPage } from './all-vendors.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    AllVendorsPageRoutingModule
  ],
  declarations: [AllVendorsPage]
})
export class AllVendorsPageModule {}
