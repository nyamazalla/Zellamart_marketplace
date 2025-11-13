import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { LoadingController, ToastController, AlertController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

@Component({
  selector: 'app-signup',
  templateUrl: './signup.page.html',
  styleUrls: ['./signup.page.scss'],
  standalone: false,
})
export class SignupPage implements OnInit, OnDestroy {

  signupForm!: FormGroup;
  profileImageFile: File | null = null;
  profileImageUrl: string | null = null;
  showPassword = false;
  private formSubscription?: Subscription;
  private readonly STORAGE_KEY = 'zellamart_signup_data';
  private isInitializing = false;

  constructor(
    private fb: FormBuilder, 
    private router: Router,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private alertController: AlertController,
  ) {}

  ngOnInit() {
    this.initializeForm();
    this.loadSavedData();
    this.setupFormAutoSave();
  }

  ngOnDestroy() {
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
    }
  }

  private initializeForm() {
    this.signupForm = this.fb.group({
      firstName: [
        '', 
        [
          Validators.required, 
          Validators.minLength(2),
          Validators.maxLength(50),
          Validators.pattern(/^[a-zA-Z\s'-]+$/) // Only letters, spaces, hyphens, and apostrophes
        ]
      ],
      lastName: [
        '', 
        [
          Validators.required, 
          Validators.minLength(2),
          Validators.maxLength(50),
          Validators.pattern(/^[a-zA-Z\s'-]+$/) // Only letters, spaces, hyphens, and apostrophes
        ]
      ],
      email: [
        '', 
        [
          Validators.required, 
          Validators.email,
          Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/) // More strict email validation
        ]
      ],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(6),
          Validators.maxLength(50),
          Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&]+$/) // at least one letter & number
        ],
      ],
      phone: [
        '', 
        [
          Validators.required, 
          Validators.pattern(/^(\+?266|0)?[0-9]{8}$/) // Lesotho phone format: +266 or 0 followed by 8 digits
        ]
      ],
      location: [
        '', 
        [
          Validators.required, 
          Validators.minLength(3),
          Validators.maxLength(100),
          Validators.pattern(/^[a-zA-Z\s'-]+$/) // Only letters, spaces, hyphens, and apostrophes
        ]
      ],
      signupCode: ['']
    });
  }

  private loadSavedData() {
    try {
      const savedData = localStorage.getItem(this.STORAGE_KEY);
      if (savedData) {
        const data = JSON.parse(savedData);
        
        // Restore form values if they exist
        if (data.step1Form) {
          this.isInitializing = true;
          this.signupForm.patchValue(data.step1Form, { emitEvent: false });
          this.isInitializing = false;
        }
        
        // Restore profile image
        if (data.profileImageUrl) {
          this.profileImageUrl = data.profileImageUrl;
        }
        
        // Note: File object cannot be stored in localStorage
        // The file will need to be re-selected if user refreshes
        // But the image preview (base64) is preserved
      }
    } catch (error) {
      console.error('Error loading saved signup data:', error);
    }
  }

  private setupFormAutoSave() {
    // Auto-save form changes with debounce to avoid excessive storage writes
    this.formSubscription = this.signupForm.valueChanges
      .pipe(debounceTime(500)) // Wait 500ms after user stops typing
      .subscribe(() => {
        if (!this.isInitializing) {
          this.saveFormData();
        }
      });
  }

  private saveFormData() {
    try {
      const formData = this.signupForm.value;
      const existingData = this.getStoredData();
      
      const dataToSave = {
        ...existingData,
        step1Form: formData,
        profileImageUrl: this.profileImageUrl,
        step: 'signup',
        lastUpdated: new Date().toISOString()
      };
      
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(dataToSave));
      
      // Also save to sessionStorage for backward compatibility
      sessionStorage.setItem('signupData', JSON.stringify({
        ...formData,
        profileImageUrl: this.profileImageUrl,
        step: 'signup'
      }));
    } catch (error) {
      console.error('Error saving signup data:', error);
    }
  }

  private getStoredData(): any {
    try {
      const savedData = localStorage.getItem(this.STORAGE_KEY);
      return savedData ? JSON.parse(savedData) : {};
    } catch (error) {
      console.error('Error reading stored data:', error);
      return {};
    }
  }

  isFieldInvalid(field: string): boolean {
    const control = this.signupForm.get(field);
    return control ? control.invalid && (control.dirty || control.touched) : false;
  }

  getErrorMessage(field: string): string {
    const control = this.signupForm.get(field);
    
    if (!control?.errors) return '';
    
    if (control.hasError('required')) {
      return `${this.getFieldLabel(field)} is required`;
    }
    
    if (control.hasError('email') || (control.hasError('pattern') && field === 'email')) {
      return 'Please enter a valid email address (e.g., name@example.com)';
    }
    
    if (control.hasError('pattern')) {
      if (field === 'phone') {
        return 'Please enter a valid phone number (e.g., +266 5621 3973 or 056213973)';
      }
      if (field === 'firstName' || field === 'lastName') {
        return `${this.getFieldLabel(field)} can only contain letters, spaces, hyphens, and apostrophes`;
      }
      if (field === 'location') {
        return 'Location can only contain letters, spaces, hyphens, and apostrophes';
      }
      if (field === 'password') {
        return 'Password must contain at least one letter and one number';
      }
      return 'Invalid format';
    }
    
    if (control.hasError('minlength')) {
      const requiredLength = control.errors?.['minlength']?.requiredLength;
      const actualLength = control.errors?.['minlength']?.actualLength || 0;
      if (field === 'password') {
        return `Password must be at least ${requiredLength} characters long`;
      }
      return `${this.getFieldLabel(field)} must be at least ${requiredLength} characters (currently ${actualLength})`;
    }
    
    if (control.hasError('maxlength')) {
      const maxLength = control.errors?.['maxlength']?.requiredLength;
      return `${this.getFieldLabel(field)} cannot exceed ${maxLength} characters`;
    }
    
    return 'Invalid input';
  }

  private getFieldLabel(field: string): string {
    const labels: { [key: string]: string } = {
      firstName: 'First name',
      lastName: 'Last name',
      email: 'Email',
      password: 'Password',
      phone: 'Phone number',
      location: 'Location'
    };
    return labels[field] || field;
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  async onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        await this.presentToast('Please select an image file', 'danger');
        return;
      }
      
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        await this.presentToast('Image size should be less than 5MB', 'danger');
        return;
      }

      this.profileImageFile = file;
      
      // Create preview URL and save to storage
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.profileImageUrl = e.target.result;
        // Save image data to storage immediately
        this.saveFormData();
      };
      reader.readAsDataURL(file);
    }
  }

  /**
   * Convert base64 data URL to File object
   * This is used when restoring data from localStorage
   */
  private base64ToFile(base64: string, filename: string, mimeType: string): File {
    const arr = base64.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || mimeType;
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  }

  async onSubmit() {
    if (this.signupForm.invalid) {
      this.signupForm.markAllAsTouched();
      
      // Get first invalid field for better user guidance
      const invalidFields = Object.keys(this.signupForm.controls).filter(
        key => this.signupForm.get(key)?.invalid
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

    // Additional validation: Check if email is already in use (optional - can be done server-side)
    const email = this.signupForm.value.email?.trim().toLowerCase();
    if (!email || !this.isValidEmail(email)) {
      await this.presentToast('Please enter a valid email address', 'danger');
      return;
    }

    // Validate phone number format more strictly
    const phone = this.signupForm.value.phone?.trim();
    if (phone && !this.isValidPhone(phone)) {
      await this.presentToast('Please enter a valid phone number (e.g., +266 5621 3973 or 056213973)', 'danger');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Creating account...',
      spinner: 'crescent'
    });

    try {
      await loading.present();
      
      // Ensure latest form data is saved
      this.saveFormData();
      
      const formData = this.signupForm.value;
      
      // Prepare data for step 2
      // Note: File object cannot be serialized to JSON, so we store the base64 URL
      // Step 2 will need to handle file conversion if needed for upload
      const signupData = {
        ...formData,
        profileImageUrl: this.profileImageUrl,
        profileImageFile: this.profileImageFile ? {
          name: this.profileImageFile.name,
          type: this.profileImageFile.type,
          size: this.profileImageFile.size,
          dataUrl: this.profileImageUrl // Store base64 for reconstruction
        } : null,
        step: 'signup'
      };
      
      // Store in sessionStorage for step 2 (for immediate access)
      sessionStorage.setItem('signupData', JSON.stringify(signupData));
      
      // Also update localStorage with step 1 completion
      const existingData = this.getStoredData();
      existingData.step1Completed = true;
      existingData.step1Form = formData;
      existingData.profileImageUrl = this.profileImageUrl;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(existingData));
      
      await this.presentToast('Step 1 completed! Proceeding to next step...', 'success');
      this.router.navigate(['/signup-group2']);
      
    } catch (error: any) {
      console.error('Signup error:', error);
      await this.presentToast(error.message || 'An error occurred during signup', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'top'
    });
    await toast.present();
  }

  async presentAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  /**
   * Validate email format
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return emailRegex.test(email);
  }

  /**
   * Validate phone number format (Lesotho format)
   */
  private isValidPhone(phone: string): boolean {
    // Remove spaces and dashes for validation
    const cleaned = phone.replace(/[\s-]/g, '');
    // Check for Lesotho format: +266 or 0 followed by 8 digits
    const phoneRegex = /^(\+?266|0)?[0-9]{8}$/;
    return phoneRegex.test(cleaned);
  }
}
