import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AIChatbotPage } from './ai-chatbot.page';

const routes: Routes = [
  {
    path: '',
    component: AIChatbotPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AIChatbotPageRoutingModule {}

