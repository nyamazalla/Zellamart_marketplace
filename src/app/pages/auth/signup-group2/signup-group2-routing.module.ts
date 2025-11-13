import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { SignupGroup2Page } from './signup-group2.page';

const routes: Routes = [
  {
    path: '',
    component: SignupGroup2Page
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class SignupGroup2PageRoutingModule {}
