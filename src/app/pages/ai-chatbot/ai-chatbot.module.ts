import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';

import { AIChatbotPageRoutingModule } from './ai-chatbot-routing.module';
import { AIChatbotPage } from './ai-chatbot.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    AIChatbotPageRoutingModule
  ],
  declarations: [AIChatbotPage]
})
export class AIChatbotPageModule {}

