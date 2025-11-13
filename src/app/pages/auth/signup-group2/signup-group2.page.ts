import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { LoadingController, ToastController, AlertController } from '@ionic/angular';
import { IonicAuthenticationService } from 'src/app/service/ionic-authentication.service';
import { FirebaseService } from 'src/app/services/firebase.service';
import { SupabaseService } from 'src/app/services/supabase.service';
import { Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

@Component({
  selector: 'app-signup-group2',
  templateUrl: './signup-group2.page.html',
  styleUrls: ['./signup-group2.page.scss'],
  standalone: false,
})
export class SignupGroup2Page implements OnInit, OnDestroy {
  signupGroup2Form!: FormGroup;
  formError: boolean = false;
  signupData: any = null;
  profileImageFile: File | null = null;
  profileImageUrl: string | null = null;
  private formSubscription?: Subscription;
  private readonly STORAGE_KEY = 'zellamart_signup_data';
  private isInitializing = false;

  constructor(
    private fb: FormBuilder, 
    private router: Router,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private alertController: AlertController,
    private authService: IonicAuthenticationService,
    private firebaseService: FirebaseService,
    private supabaseService: SupabaseService
  ) {}

  ngOnInit() {
    this.initializeForm();
    this.loadSignupData();
    this.setupFormAutoSave();
    this.debugRegistrationProcess();
  }

  ngOnDestroy() {
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
    }
  }

  private initializeForm() {
    this.signupGroup2Form = this.fb.group({
      idType: ['', Validators.required],
      idNumber: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(20)]],
      dateOfBirth: ['', [Validators.required, this.validateDateOfBirth.bind(this)]],
      gender: ['', Validators.required],
      agreeAll: [false],
      acceptTerms: [false, Validators.requiredTrue]
    });

    // Add dynamic validation for ID number based on ID type
    this.signupGroup2Form.get('idType')?.valueChanges.subscribe(idType => {
      const idNumberControl = this.signupGroup2Form.get('idNumber');
      if (idNumberControl) {
        // Reset validation
        idNumberControl.clearValidators();
        idNumberControl.setValidators([Validators.required]);
        
        // Add type-specific validation
        if (idType === 'nationalId') {
          idNumberControl.addValidators([
            Validators.minLength(8),
            Validators.maxLength(15),
            Validators.pattern(/^[A-Z0-9]+$/) // Alphanumeric for National ID
          ]);
        } else if (idType === 'passport') {
          idNumberControl.addValidators([
            Validators.minLength(6),
            Validators.maxLength(20),
            Validators.pattern(/^[A-Z0-9]+$/) // Alphanumeric for Passport
          ]);
        } else if (idType === 'driversLicense') {
          idNumberControl.addValidators([
            Validators.minLength(5),
            Validators.maxLength(20),
            Validators.pattern(/^[A-Z0-9]+$/) // Alphanumeric for Driver's License
          ]);
        }
        
        idNumberControl.updateValueAndValidity();
      }
    });
  }

  /**
   * Custom validator for date of birth
   */
  private validateDateOfBirth(control: AbstractControl): ValidationErrors | null {
    if (!control.value) {
      return null; // Let required validator handle empty values
    }

    const selectedDate = new Date(control.value);
    const today = new Date();
    const minAge = 13; // Minimum age requirement
    const maxAge = 120; // Maximum reasonable age
    const minDate = new Date(today.getFullYear() - maxAge, today.getMonth(), today.getDate());
    const maxDate = new Date(today.getFullYear() - minAge, today.getMonth(), today.getDate());

    if (isNaN(selectedDate.getTime())) {
      return { invalidDate: { message: 'Please enter a valid date' } };
    }

    if (selectedDate > maxDate) {
      return { tooYoung: { message: `You must be at least ${minAge} years old to register` } };
    }

    if (selectedDate < minDate) {
      return { tooOld: { message: 'Please enter a valid date of birth' } };
    }

    if (selectedDate > today) {
      return { futureDate: { message: 'Date of birth cannot be in the future' } };
    }

    return null;
  }

  loadSignupData() {
    try {
      // Try to load from localStorage first (persistent storage)
      let storedData = localStorage.getItem(this.STORAGE_KEY);
      let data: any = null;

      if (storedData) {
        data = JSON.parse(storedData);
        
        // Load step 1 data
        if (data.step1Form) {
          this.signupData = {
            ...data.step1Form,
            profileImageUrl: data.profileImageUrl
          };
        }
        
        // Restore step 2 form data if it exists
        if (data.step2Form) {
          this.isInitializing = true;
          this.signupGroup2Form.patchValue(data.step2Form, { emitEvent: false });
          this.isInitializing = false;
        }
        
        // Restore profile image
        if (data.profileImageUrl) {
          this.profileImageUrl = data.profileImageUrl;
          // Convert base64 to File object for upload
          this.profileImageFile = this.base64ToFile(
            data.profileImageUrl,
            'profile-image.jpg',
            'image/jpeg'
          );
        }
      }
      
      // Fallback to sessionStorage for backward compatibility
      if (!this.signupData) {
        const sessionData = sessionStorage.getItem('signupData');
        if (sessionData) {
          const sessionParsed = JSON.parse(sessionData);
          this.signupData = sessionParsed;
          this.profileImageUrl = sessionParsed.profileImageUrl;
          
          // Convert base64 to File if we have image data
          if (sessionParsed.profileImageFile?.dataUrl) {
            this.profileImageFile = this.base64ToFile(
              sessionParsed.profileImageFile.dataUrl,
              sessionParsed.profileImageFile.name || 'profile-image.jpg',
              sessionParsed.profileImageFile.type || 'image/jpeg'
            );
          } else if (this.profileImageUrl) {
            this.profileImageFile = this.base64ToFile(
              this.profileImageUrl,
              'profile-image.jpg',
              'image/jpeg'
            );
          }
          
          // If we loaded from sessionStorage, also save to localStorage for persistence
          if (this.signupData) {
            const dataToSave = {
              step1Form: {
                firstName: this.signupData.firstName,
                lastName: this.signupData.lastName,
                email: this.signupData.email,
                password: this.signupData.password,
                phone: this.signupData.phone,
                location: this.signupData.location,
                signupCode: this.signupData.signupCode
              },
              profileImageUrl: this.profileImageUrl,
              step: 'signup-group2',
              lastUpdated: new Date().toISOString()
            };
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(dataToSave));
          }
        }
      }
      
      if (!this.signupData) {
        // If no data found, redirect back to signup
        this.router.navigate(['/signup']);
        return;
      }
      
      // Ensure sessionStorage is updated with current data for compatibility
      if (this.signupData) {
        const sessionData = {
          ...this.signupData,
          profileImageUrl: this.profileImageUrl
        };
        sessionStorage.setItem('signupData', JSON.stringify(sessionData));
      }
    } catch (error) {
      console.error('Error loading signup data:', error);
      this.router.navigate(['/signup']);
    }
  }

  private setupFormAutoSave() {
    // Auto-save form changes with debounce
    this.formSubscription = this.signupGroup2Form.valueChanges
      .pipe(debounceTime(500))
      .subscribe(() => {
        if (!this.isInitializing) {
          this.saveFormData();
        }
      });
  }

  private saveFormData() {
    try {
      const formData = this.signupGroup2Form.value;
      const existingData = this.getStoredData();
      
      const dataToSave = {
        ...existingData,
        step2Form: formData,
        step: 'signup-group2',
        lastUpdated: new Date().toISOString()
      };
      
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(dataToSave));
      
      // Also update sessionStorage for backward compatibility and immediate access
      if (this.signupData) {
        const sessionData = {
          ...this.signupData,
          ...formData,
          profileImageUrl: this.profileImageUrl
        };
        sessionStorage.setItem('signupData', JSON.stringify(sessionData));
      }
    } catch (error) {
      console.error('Error saving signup group2 data:', error);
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

  /**
   * Convert base64 data URL to File object
   */
  private base64ToFile(base64: string, filename: string, mimeType: string): File {
    try {
      const arr = base64.split(',');
      const mime = arr[0].match(/:(.*?);/)?.[1] || mimeType;
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new File([u8arr], filename, { type: mime });
    } catch (error) {
      console.error('Error converting base64 to file:', error);
      // Return a dummy file if conversion fails
      return new File([], filename, { type: mimeType });
    }
  }

  /**
   * Clear signup data from storage
   */
  private clearSignupData() {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
      sessionStorage.removeItem('signupData');
    } catch (error) {
      console.error('Error clearing signup data:', error);
    }
  }

  isFieldInvalid(field: string): boolean {
    const control = this.signupGroup2Form.get(field);
    return control ? control.invalid && (control.dirty || control.touched) : false;
  }

  getErrorMessage(field: string): string {
    const control = this.signupGroup2Form.get(field);
    
    if (!control?.errors) return '';
    
    if (control.hasError('required')) {
      if (field === 'acceptTerms') {
        return 'You must accept the Terms and Conditions to continue';
      }
      return `${this.getFieldLabel(field)} is required`;
    }
    
    if (control.hasError('minlength')) {
      const requiredLength = control.errors?.['minlength']?.requiredLength;
      const actualLength = control.errors?.['minlength']?.actualLength || 0;
      if (field === 'idNumber') {
        const idType = this.signupGroup2Form.get('idType')?.value;
        if (idType === 'nationalId') {
          return `National ID must be at least ${requiredLength} characters (currently ${actualLength})`;
        } else if (idType === 'passport') {
          return `Passport number must be at least ${requiredLength} characters (currently ${actualLength})`;
        } else if (idType === 'driversLicense') {
          return `Driver's License number must be at least ${requiredLength} characters (currently ${actualLength})`;
        }
      }
      return `${this.getFieldLabel(field)} must be at least ${requiredLength} characters (currently ${actualLength})`;
    }
    
    if (control.hasError('maxlength')) {
      const maxLength = control.errors?.['maxlength']?.requiredLength;
      return `${this.getFieldLabel(field)} cannot exceed ${maxLength} characters`;
    }
    
    if (control.hasError('pattern')) {
      if (field === 'idNumber') {
        return 'ID number can only contain letters and numbers (no spaces or special characters)';
      }
      return 'Invalid format';
    }
    
    if (control.hasError('tooYoung')) {
      return control.errors?.['tooYoung']?.message || 'You must be at least 13 years old';
    }
    
    if (control.hasError('tooOld')) {
      return control.errors?.['tooOld']?.message || 'Please enter a valid date of birth';
    }
    
    if (control.hasError('futureDate')) {
      return control.errors?.['futureDate']?.message || 'Date of birth cannot be in the future';
    }
    
    if (control.hasError('invalidDate')) {
      return control.errors?.['invalidDate']?.message || 'Please enter a valid date';
    }
    
    if (control.hasError('requiredTrue') && field === 'acceptTerms') {
      return 'You must accept the Terms and Conditions to continue';
    }
    
    return 'Invalid input';
  }

  private getFieldLabel(field: string): string {
    const labels: { [key: string]: string } = {
      idType: 'ID Type',
      idNumber: 'ID Number',
      dateOfBirth: 'Date of Birth',
      gender: 'Gender',
      acceptTerms: 'Terms and Conditions'
    };
    return labels[field] || field;
  }

  goBack() {
    // Save form data before navigating back
    this.saveFormData();
    this.router.navigate(['/signup']);
  }

  async onSubmit() {
    if (this.signupGroup2Form.invalid) {
      this.signupGroup2Form.markAllAsTouched();
      
      // Get first invalid field for better user guidance
      const invalidFields = Object.keys(this.signupGroup2Form.controls).filter(
        key => this.signupGroup2Form.get(key)?.invalid
      );
      
      if (invalidFields.length > 0) {
        const firstInvalidField = invalidFields[0];
        const errorMessage = this.getErrorMessage(firstInvalidField);
        await this.presentToast(`Please fix: ${errorMessage}`, 'danger');
      } else {
        await this.presentToast('Please fill all required fields correctly', 'danger');
      }
      return;
    }

    // Additional validation before submission
    const formData = this.signupGroup2Form.value;
    
    // Validate date of birth
    if (formData.dateOfBirth) {
      const dob = new Date(formData.dateOfBirth);
      const today = new Date();
      const age = today.getFullYear() - dob.getFullYear();
      const monthDiff = today.getMonth() - dob.getMonth();
      
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        const actualAge = age - 1;
        if (actualAge < 13) {
          await this.presentToast('You must be at least 13 years old to register', 'danger');
          return;
        }
      } else if (age < 13) {
        await this.presentToast('You must be at least 13 years old to register', 'danger');
        return;
      }
    }

    // Validate ID number format based on ID type
    if (formData.idType && formData.idNumber) {
      const idNumber = formData.idNumber.trim().toUpperCase();
      if (!this.isValidIdNumber(idNumber, formData.idType)) {
        let errorMsg = 'Invalid ID number format';
        if (formData.idType === 'nationalId') {
          errorMsg = 'National ID must be 8-15 alphanumeric characters';
        } else if (formData.idType === 'passport') {
          errorMsg = 'Passport number must be 6-20 alphanumeric characters';
        } else if (formData.idType === 'driversLicense') {
          errorMsg = 'Driver\'s License number must be 5-20 alphanumeric characters';
        }
        await this.presentToast(errorMsg, 'danger');
        return;
      }
    }
  
    const loading = await this.loadingController.create({
      message: 'Registering...',
      spinner: 'crescent'
    });
    await loading.present();
  
    try {
      const formData = this.signupGroup2Form.value;

      //'-----------------around----------------------------//

      // Step 1: Create account with Supabase Auth
const emailRaw = this.signupData?.email;
const passwordRaw = this.signupData?.password;
const fullName = `${this.signupData?.firstName} ${this.signupData?.lastName}`;

// Validate
if (!emailRaw || !passwordRaw) {
  await this.presentToast('Email or password is missing', 'danger');
  console.error('Email or password is missing:', emailRaw, passwordRaw);
  return;
}

// Sanitizing email
const email = emailRaw.trim().toLowerCase();
const password = passwordRaw.trim();

// Extra check: simple regex for email format
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
if (!emailRegex.test(email)) {
  await this.presentToast('Invalid email format', 'danger');
  console.error('Invalid email format:', email);
  return;
}

      //____________________________________________________//
  
      // Step 1: Create account with Supabase Auth
      const createdUser = await this.supabaseService.registerUser(
        email,
        password,
        fullName
      );

    
      const userId = createdUser?.id;
      if (!userId) {
        console.error('User ID is missing. Cannot upload profile image.');
        await this.presentToast('Failed to register user', 'danger');
        return;
      }

// Upload profile image if file exists
let profileUrl: string | null = null;
if (this.profileImageFile) {
  profileUrl = await this.supabaseService.uploadProfileImage(
    this.profileImageFile,
    userId
  );
}

  
      // Step 3: Save user to Supabase Database
      try {
        await this.supabaseService.saveUserToDatabase({
          id: userId,
          email,
          firstname: this.signupData.firstName,
          lastname: this.signupData.lastName,
          phone: this.signupData.phone,
          location: this.signupData.location, // Fixed: use signupData.location from step 1
          gender: formData.gender,
          dateofbirth: formData.dateOfBirth,
          idtype: formData.idType,
          idnumber: formData.idNumber,
          profileimageurl: profileUrl,
          createdat: new Date(),
        });
      } catch (dbError: any) {
        console.error('Failed to save user to database:', dbError);
        await this.presentToast('Failed to save user details', 'danger');
        return;
      }

      // Clear signup data from storage after successful registration
      this.clearSignupData();
          // Clear user session before logging in after registration
          localStorage.removeItem('zellamart_user');
  

      // Store user in localStorage for session management
      localStorage.setItem('zellamart_user', JSON.stringify({
        uid: createdUser.id,
        email: createdUser.email || email,
        fullName: (createdUser.user_metadata as any)?.full_name || fullName,
        role: 'customer'
      }));

      await this.presentToast('Account created successfully!', 'success');
      this.router.navigate(['/dashboard']);
  
    } catch (error: any) {
      console.error(error);
      await this.presentToast(error.message || 'Registration failed', 'danger');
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

  getMaxDate(): string {
    const today = new Date();
    const year = today.getFullYear() - 13; // Minimum age 13
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  openTerms(event: Event) {
    event.preventDefault();
    // TODO: Open terms modal or navigate to terms page
    console.log('Open terms');
  }

  openPrivacy(event: Event) {
    event.preventDefault();
    // TODO: Open privacy modal or navigate to privacy page
    console.log('Open privacy');
  }

  private async debugRegistrationProcess() {
    // Testing Firestore connection
    try {
      console.log('Testing Firestore connection...');
      // You can add a simple test document write here if needed
      // this.toastController.create({
      //   message: 'Firestore connection test successful',
      //   duration: 3000,
      //   color: 'success'
      // });
    } catch (error) {
      console.error('Firestore connection test failed:', error);
    }
  }

  /**
   * Validate ID number format based on ID type
   */
  private isValidIdNumber(idNumber: string, idType: string): boolean {
    if (!idNumber || !idType) return false;
    
    // Remove spaces and convert to uppercase
    const cleaned = idNumber.replace(/\s/g, '').toUpperCase();
    
    // Check if alphanumeric
    if (!/^[A-Z0-9]+$/.test(cleaned)) {
      return false;
    }
    
    // Type-specific length validation
    if (idType === 'nationalId') {
      return cleaned.length >= 8 && cleaned.length <= 15;
    } else if (idType === 'passport') {
      return cleaned.length >= 6 && cleaned.length <= 20;
    } else if (idType === 'driversLicense') {
      return cleaned.length >= 5 && cleaned.length <= 20;
    }
    
    return cleaned.length >= 5 && cleaned.length <= 20;
  }
}
