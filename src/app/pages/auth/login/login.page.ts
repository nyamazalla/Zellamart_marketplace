import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from 'src/app/services/supabase.service';
import { ToastController, LoadingController, AlertController } from '@ionic/angular';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage {
  [x: string]: any;
  loginForm: FormGroup;
  showPassword = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private supabaseService: SupabaseService,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private alertController: AlertController
  ) {
    this.loginForm = this.fb.group({
      email: [
        '',
        [
          Validators.required,
          Validators.email,
          Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,4}$/),
        ],
      ],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(6), // Supabase minimum
          Validators.maxLength(50) // optional
        ],
      ],
    });
  }

  isFieldInvalid(field: string): boolean {
    return this.loginForm.controls[field].invalid && this.loginForm.controls[field].touched;
  }

  getErrorMessage(field: string): string {
    const control = this.loginForm.get(field);
    if (!control?.errors) return '';
    
    if (control.hasError('required')) {
      return `${this.getFieldLabel(field)} is required`;
    }
    
    if (control.hasError('email') || (control.hasError('pattern') && field === 'email')) {
      return 'Please enter a valid email address (e.g., name@example.com)';
    }
    
    if (control.hasError('pattern')) {
      if (field === 'email') {
        return 'Email format is invalid. Please use format: name@example.com';
      }
      return 'Invalid format';
    }
    
    if (control.hasError('minlength')) {
      const requiredLength = control.errors?.['minlength']?.requiredLength;
      const actualLength = control.errors?.['minlength']?.actualLength || 0;
      if (field === 'password') {
        return `Password must be at least ${requiredLength} characters (currently ${actualLength})`;
      }
      return `${this.getFieldLabel(field)} must be at least ${requiredLength} characters`;
    }
    
    if (control.hasError('maxlength')) {
      const maxLength = control.errors?.['maxlength']?.requiredLength;
      return `${this.getFieldLabel(field)} cannot exceed ${maxLength} characters`;
    }
    
    return 'Invalid input';
  }

  private getFieldLabel(field: string): string {
    const labels: { [key: string]: string } = {
      email: 'Email',
      password: 'Password'
    };
    return labels[field] || field;
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  async onLogin() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      
      // Get first invalid field for better user guidance
      const invalidFields = Object.keys(this.loginForm.controls).filter(
        key => this.loginForm.get(key)?.invalid
      );
      
      if (invalidFields.length > 0) {
        const firstInvalidField = invalidFields[0];
        const errorMessage = this.getErrorMessage(firstInvalidField);
        await this.presentToast(`Please fix: ${errorMessage}`, 'danger');
      } else {
        await this.presentToast('Please correct the errors in the form', 'danger');
      }
      return;
    }
  
    const loading = await this.loadingController.create({
      message: 'Signing you in...',
      spinner: 'crescent',
    });
    await loading.present();
  
    try {
      // Trim and normalize input
      let email = this.loginForm.value.email?.trim();
      let password = this.loginForm.value.password?.trim();
  
      // Extra safety checks before calling Supabase
      if (!email || !password) {
        await loading.dismiss();
        await this.presentToast('Email and password are required', 'danger');
        return;
      }

      // Validate email format
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      email = email.toLowerCase();
      if (!emailRegex.test(email)) {
        await loading.dismiss();
        await this.presentToast('Please enter a valid email address', 'danger');
        return;
      }

      // Validate password length
      if (password.length < 6) {
        await loading.dismiss();
        await this.presentToast('Password must be at least 6 characters long', 'danger');
        return;
      }

      if (password.length > 50) {
        await loading.dismiss();
        await this.presentToast('Password cannot exceed 50 characters', 'danger');
        return;
      }
  
        
      // Supabase login
      const user = await this.supabaseService.loginUser(email, password);
  
      if (!user) {
        throw new Error('Login failed: User not found');
      }


      // Admin login shortcut
      if (email === 'sello@gmail.com' && password === 'sello@123S') {
        await loading.dismiss();
        await this.presentToast('Admin login successful!', 'success');
        this.router.navigate(['/admin/admin-dashboard']);
      // Store user in localStorage for session management
      localStorage.setItem('zellamart_user', JSON.stringify({
        uid: user.id,
        email: user.email,
        fullName: (user.user_metadata as any)?.full_name || '',
        role: 'admin'
      }));
        this.loginForm.reset();
        return;
      }

  
      // Fetch additional user data from "users" table to check account status
      const { data: userData, error } = await this.supabaseService
        .getUserById(user.id);
  
      if (error) {
        console.warn('Failed to fetch user data:', error.message);
        // If we can't fetch user data, allow login but log the warning
      }
  
      // Check if user is blocked or deactivated
      if (userData && userData.length > 0) {
        const userRecord = userData[0];
        const isBlocked = userRecord.isblocked === true;
        const isDeactivated = userRecord.accountstatus === 'deactivated' || userRecord.accountstatus === 'blocked';
        const isInactive = userRecord.isactive === false;
  
        if (isBlocked || isDeactivated || isInactive) {
          await loading.dismiss();
          // Logout the user immediately
          await this.supabaseService.logoutUser();
          
          // Show alert with admin contact information
          await this.showAccountStatusAlert(userRecord);
          return;
        }
      }
  
      // Store session locally
      localStorage.setItem('zellamart_user', JSON.stringify({
        uid: user.id,
        email: user.email,
        role: 'customer',
        ...userData?.[0] // assuming getUserById returns an array
      }));
  
      await loading.dismiss();
      await this.presentToast('Welcome back!', 'success');
      this.router.navigate(['/dashboard']);
      this.loginForm.reset();
  
    } catch (error: any) {
      await loading.dismiss();
      console.error('Login error:', error);
      
      // Provide more specific error messages based on error type
      let errorMessage = 'Login failed. Please check your credentials.';
      
      if (error.message) {
        const errorMsg = error.message.toLowerCase();
        if (errorMsg.includes('invalid login credentials') || errorMsg.includes('invalid credentials')) {
          errorMessage = 'Invalid email or password. Please check your credentials and try again.';
        } else if (errorMsg.includes('email not confirmed') || errorMsg.includes('email not verified')) {
          errorMessage = 'Please verify your email address before logging in. Check your inbox for a verification link.';
        } else if (errorMsg.includes('too many requests') || errorMsg.includes('rate limit')) {
          errorMessage = 'Too many login attempts. Please wait a few minutes and try again.';
        } else if (errorMsg.includes('network') || errorMsg.includes('connection')) {
          errorMessage = 'Network error. Please check your internet connection and try again.';
        } else {
          errorMessage = error.message;
        }
      }
      
      await this.presentToast(errorMessage, 'danger');
    }
  }
  

  goToSignup() {
    this.router.navigate(['/signup']);
  }

  goToRegister() {
    this.router.navigate(['/register']);
  }

  goToDashWithoutValidation() {
    this.router.navigate(['/admin/admin-dashboard']);
  }

  forgotPassword(event: Event) {
    event.preventDefault();
    this.presentToast('Forgot password feature coming soon!', 'warning');
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'top',
    });
    await toast.present();
  }

  /**
   * Show alert when user account is blocked or deactivated
   */
  async showAccountStatusAlert(userRecord: any) {
    const status = userRecord.accountstatus || (userRecord.isblocked ? 'blocked' : 'inactive');
    const reason = userRecord.reason || 'Please contact our support team for more information.';
    
    let statusMessage = '';
    let statusIcon = '⚠️';
    if (status === 'blocked') {
      statusMessage = 'Your account has been blocked.';
      statusIcon = '🔒';
    } else if (status === 'deactivated') {
      statusMessage = 'Your account has been deactivated.';
      statusIcon = '🚫';
    } else if (!userRecord.isactive) {
      statusMessage = 'Your account is currently inactive.';
      statusIcon = '⏸️';
    } else {
      statusMessage = 'Your account access has been restricted.';
      statusIcon = '⚠️';
    }

    // Format message as clean, professional plain text
    const message = `REASON FOR RESTRICTION\n${reason}\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\nSUPPORT CONTACT INFORMATION\n\nEmail: support@zellamart.com\nPhone: +266 5621 3973\nWhatsApp: +266 5621 3973\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\nSUPPORT AVAILABILITY\n\n• Monday - Friday: 8:00 AM - 5:00 PM (SAST)\n• Saturday: 9:00 AM - 1:00 PM (SAST)\n• Sunday: Closed\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\nIf you believe this restriction is in error, please contact our support team using any of the methods listed above. Our team will review your case promptly and assist you accordingly.`;

    const alert = await this.alertController.create({
      header: `${statusIcon} Account Access Restricted`,
      subHeader: statusMessage,
      message: message,
      buttons: [
        {
          text: 'I Understand',
          handler: () => {
            // Clear any stored user data
            localStorage.removeItem('zellamart_user');
          }
        }
      ],
      cssClass: 'account-status-alert'
    });

    await alert.present();
  }
}
