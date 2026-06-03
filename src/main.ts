import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { ddsAuthInterceptor } from './app/core/dds-auth.interceptor';

bootstrapApplication(AppComponent, {
  providers: [provideHttpClient(withFetch(), withInterceptors([ddsAuthInterceptor]))]
}).catch((err) => console.error(err));
