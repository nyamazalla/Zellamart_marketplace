import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';

import { AppModule } from './app/app.module';
import 'swiper/element/bundle';
// import { defineCustomElements } from 'swiper';
// import { defineCustomElements } from 'swiper/element/bundle';

// ✅ Register Swiper web components globally
// defineCustomElements();



platformBrowserDynamic().bootstrapModule(AppModule)
  .catch(err => console.log(err));
