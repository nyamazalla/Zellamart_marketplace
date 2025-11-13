import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { SignupGroup2PageRoutingModule } from './signup-group2-routing.module';

import { SignupGroup2Page } from './signup-group2.page';

@NgModule({
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    IonicModule,
    SignupGroup2PageRoutingModule
  ],
  declarations: [SignupGroup2Page]
})
export class SignupGroup2PageModule {}
