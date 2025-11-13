import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { LoadingController, ToastController } from '@ionic/angular';
// import { IonicAuthenticationService } from '../service/ionic-authentication.service';
import { IonicAuthenticationService } from 'src/app/service/ionic-authentication.service';

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
  standalone: false,
})
export class RegisterPage {
  registerForm: FormGroup;
  showPassword = false;
  validationUserMessage = '';
  imageUrl: string | null = null;
  
  // Injection
  constructor(
    private fb: FormBuilder,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private authService: IonicAuthenticationService,
    private router: Router
  ) {
    this.registerForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: [
        '', 
        [
          Validators.required, 
          Validators.email, 
          Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,4}$/)
        ]
      ],
      password: [
        '', 
        [
          Validators.required,
          Validators.minLength(6),
          Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&]{6,}$/)
        ]
      ],
      contact: [
        '', 
        [
          Validators.required,
          Validators.pattern(/^[0-9]{8,15}$/)
        ]
      ],
      location: ['', [Validators.required, Validators.minLength(3)]]
    });
  }

  isFieldInvalid(field: string): boolean {
    const control = this.registerForm.get(field);
    return control ? control.invalid && (control.dirty || control.touched) : false;
  }

  getErrorMessage(field: string): string {
    const control = this.registerForm.get(field);
    
    if (!control?.errors) return '';
    
    if (control.hasError('required')) return 'This field is required';
    if (control.hasError('email')) return 'Invalid email format';
    if (control.hasError('pattern')) {
      switch(field) {
        case 'password': 
          return 'Password must contain letters and numbers';
        case 'contact':
          return 'Invalid phone number format';
        default:
          return 'Invalid format';
      }
    }
    if (control.hasError('minlength')) {
      const requiredLength = control.errors?.['minlength']?.requiredLength;
      return `Minimum ${requiredLength} characters required`;
    }
    return 'Invalid input';
  }
  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  async onSubmit() {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      await this.presentToast('Please correct the errors in the form', 'danger');
      return;
    }
    const loading = await this.loadingController.create({
      message: 'Registering...',
      spinner: 'crescent'
    });

    try {
      await loading.present();
      
      const formData = this.registerForm.value;
      await this.authService.userRegistration(formData);
      
      await this.presentToast('Registration successful!', 'success');
      this.registerForm.reset();
      this.router.navigate(['/login']);
      
    } catch (error: any) {
      console.error('Registration error:', error);
      this.validationUserMessage = error.message || 'Unknown registration error';
      await this.presentToast(this.validationUserMessage, 'danger');
      
    } finally {
      await loading.dismiss();
    }
  }

  async onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.imageUrl = await this.authService.uploadImage(file, 'profile-images');
      console.log('Uploaded image URL:', this.imageUrl);
    }
  }

  async presentToast(message: string, color: 'success' | 'danger') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'top'
    });
    await toast.present();
  }
}
