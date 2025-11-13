import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { ToastController, LoadingController, AlertController, NavController } from '@ionic/angular';
import { SupabaseService } from 'src/app/services/supabase.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-account',
  templateUrl: './account.page.html',
  styleUrls: ['./account.page.scss'],
  standalone: false,
})
export class AccountPage implements OnInit {
  accountForm!: FormGroup;
  userId: string | null = null;
  isLoading = false;
  user: any = null;
  isEditing = false;
  editForm: any = {};
  addresses: any[] = [];
  isEditingAddress = false;
  editingAddress: any = null;
  newAddress: any = {};
  profileImageUrl: string | null = null;
  isUploadingImage = false;

  constructor(
    private fb: FormBuilder,
    private supabaseService: SupabaseService,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private alertController: AlertController,
    private navController: NavController,
    private router: Router
  ) {}

  ngOnInit() {
    this.initializeForm();
    this.loadUserData();
  }

  // ✅ Initialize Reactive Form
  initializeForm() {
    this.accountForm = this.fb.group({
      full_name: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required, Validators.pattern('^[0-9]{8,15}$')]],
      addresses: this.fb.array([]),
    });
  }

  // ✅ Helper getter for addresses FormArray
  get addressesFormArray(): FormArray {
    return this.accountForm.get('addresses') as FormArray;
  }

  // ✅ Load user data from localStorage + Supabase
  async loadUserData(showLoading: boolean = true) {
    this.isLoading = true;
    let loading: HTMLIonLoadingElement | null = null;
    
    if (showLoading) {
      loading = await this.loadingController.create({ message: 'Loading account...' });
      await loading.present();
    }

    try {
      const storedUser = localStorage.getItem('zellamart_user');
      if (!storedUser) throw new Error('User not logged in');

      const parsedUser = JSON.parse(storedUser);
      if (!parsedUser || typeof parsedUser.uid !== 'string') throw new Error('Invalid user data');

      this.userId = parsedUser.uid;

      // Fetch full user data from Supabase
      const { data: userData, error } = await this.supabaseService.getUserById(this.userId!);
      if (error) throw error;
      
      if (userData && userData.length > 0) {
        const rawUser = userData[0];
        
        // Map Supabase fields (lowercase) to user object with both formats for compatibility
        const firstName = rawUser.firstname || '';
        const lastName = rawUser.lastname || '';
        const displayName = rawUser.displayname || `${firstName} ${lastName}`.trim() || rawUser.email || 'User';
        
        this.user = {
          ...rawUser,
          // Keep original database fields
          id: rawUser.id,
          email: rawUser.email || '',
          phone: rawUser.phone || '',
          // Map lowercase to camelCase for compatibility
          profileImageUrl: rawUser.profileimageurl || null,
          profileimageurl: rawUser.profileimageurl || null,
          firstName: firstName,
          lastName: lastName,
          firstname: firstName,
          lastname: lastName,
          full_name: displayName, // For compatibility with existing code
          displayName: displayName,
          displayname: rawUser.displayname || displayName,
          location: rawUser.location || '',
          dateOfBirth: rawUser.dateofbirth || '',
          dateofbirth: rawUser.dateofbirth || '',
          gender: rawUser.gender || '',
          idType: rawUser.idtype || '',
          idtype: rawUser.idtype || '',
          idNumber: rawUser.idnumber || '',
          idnumber: rawUser.idnumber || '',
          role: rawUser.role || 'customer',
          isEmailVerified: rawUser.isemailverified || false,
          isemailverified: rawUser.isemailverified || false,
          addresses: rawUser.addresses || []
        };
        
        // Set profile image URL
        this.profileImageUrl = this.user.profileImageUrl || this.user.profileimageurl || null;
        
        // Update form values
        this.accountForm.patchValue({
          full_name: displayName,
          email: this.user.email || '',
          phone: this.user.phone || '',
        });

        // Load addresses if available
        this.addresses = this.user.addresses || [];
        this.addressesFormArray.clear();
        (this.user.addresses || []).forEach((addr: any) => {
          this.addressesFormArray.push(this.fb.control(addr, Validators.required));
        });
        
        // Update localStorage with fresh data
        localStorage.setItem('zellamart_user', JSON.stringify({
          uid: this.userId,
          email: this.user.email,
          fullName: displayName,
          role: this.user.role
        }));
      } else {
        console.warn('No user data found for this ID.');
        // Fallback to localStorage data
        this.user = parsedUser;
        this.profileImageUrl = this.user.profileImageUrl || this.user.profileimageurl || null;
      }

    } catch (error: any) {
      console.error('Error loading user data:', error);
      if (showLoading) {
        await this.presentToast(error.message || 'Failed to load account data', 'danger');
      }
    } finally {
      this.isLoading = false;
      if (loading) {
        await loading.dismiss();
      }
    }
  }

  // Toggle edit mode
  toggleEdit() {
    if (this.isEditing) {
      this.isEditing = false;
      this.editForm = {};
    } else {
      this.isEditing = true;
      this.editForm = {
        firstName: this.user.firstName || this.user.full_name?.split(' ')[0] || '',
        lastName: this.user.lastName || this.user.full_name?.split(' ').slice(1).join(' ') || '',
        email: this.user.email || '',
        phone: this.user.phone || '',
        location: this.user.location || '',
        dateOfBirth: this.user.dateOfBirth || '',
        gender: this.user.gender || '',
        idType: this.user.idType || '',
        idNumber: this.user.idNumber || ''
      };
    }
  }

  // Save profile changes
  async saveProfile() {
    if (!this.userId) {
      await this.presentToast('User not logged in', 'danger');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Saving your changes...',
      spinner: 'crescent',
    });
    await loading.present();

    try {
      // Map form data to database schema (all lowercase/snake_case)
      const firstName = this.editForm.firstName?.trim() || '';
      const lastName = this.editForm.lastName?.trim() || '';
      const fullName = `${firstName} ${lastName}`.trim();
      const email = this.editForm.email?.trim().toLowerCase() || '';
      const phone = this.editForm.phone?.trim() || '';
      
      // Build update object with database field names
      const updatedData: any = {
        firstname: firstName,
        lastname: lastName,
        displayname: fullName || email || '',
        email: email,
        phone: phone,
        location: this.editForm.location?.trim() || null,
        dateofbirth: this.editForm.dateOfBirth || null,
        gender: this.editForm.gender || null,
        idtype: this.editForm.idType || null,
        idnumber: this.editForm.idNumber || null,
        updatedat: new Date().toISOString()
      };

      // Remove fields with empty strings for optional fields (keep null for clearing)
      // Required fields (email, phone, firstname, lastname) should always be included
      if (!updatedData.location) updatedData.location = null;
      if (!updatedData.dateofbirth) updatedData.dateofbirth = null;
      if (!updatedData.gender) updatedData.gender = null;
      if (!updatedData.idtype) updatedData.idtype = null;
      if (!updatedData.idnumber) updatedData.idnumber = null;

      // Update Supabase with database schema field names
      await this.supabaseService.updateUser(this.userId, updatedData);

      // Reload user data to get the latest from database (without showing loading spinner)
      await this.loadUserData(false);

      this.isEditing = false;
      await this.presentToast('Profile updated successfully!', 'success');
    } catch (error: any) {
      console.error('Update error:', error);
      await this.presentToast(error.message || 'Failed to update profile', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  // Handle file selection for profile image
  async onFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    this.isUploadingImage = true;
    const loading = await this.loadingController.create({
      message: 'Uploading image...',
      spinner: 'crescent',
    });
    await loading.present();

    try {
      const imageUrl = await this.supabaseService.uploadProfileImage(file, this.userId);
      if (imageUrl) {
        // Update user profile with new image URL (using database field name)
        await this.supabaseService.updateUser(this.userId!, { 
          profileimageurl: imageUrl,
          updatedat: new Date().toISOString()
        });
        
        // Reload user data to get the latest from database (without showing loading spinner)
        await this.loadUserData(false);

        await this.presentToast('Profile image updated successfully!', 'success');
      } else {
        await this.presentToast('Failed to upload image', 'danger');
      }
    } catch (error: any) {
      console.error('Image upload error:', error);
      await this.presentToast(error.message || 'Failed to upload image', 'danger');
    } finally {
      this.isUploadingImage = false;
      await loading.dismiss();
    }
  }

  // Add new address
  addAddress() {
    this.newAddress = {
      firstName: '',
      lastName: '',
      company: '',
      street: '',
      apartment: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'Lesotho',
      phone: '',
      type: 'shipping',
      isDefault: false
    };
    this.isEditingAddress = true;
  }

  // Edit address
  editAddress(address: any) {
    this.editingAddress = address;
    this.newAddress = { ...address };
    this.isEditingAddress = true;
  }

  // Save address
  async saveAddress() {
    if (!this.newAddress.firstName || !this.newAddress.lastName || !this.newAddress.street || !this.newAddress.city) {
      await this.presentToast('Please fill in all required fields', 'warning');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Saving address...',
      spinner: 'crescent',
    });
    await loading.present();

    try {
      if (this.editingAddress) {
        // Update existing address
        const index = this.addresses.findIndex(addr => addr === this.editingAddress);
        if (index !== -1) {
          this.addresses[index] = { ...this.newAddress };
        }
      } else {
        // Add new address
        this.addresses.push({ ...this.newAddress });
      }

      // Update in Supabase
      await this.supabaseService.updateAddresses(this.userId!, this.addresses);

      // Update local user object
      this.user.addresses = this.addresses;
      localStorage.setItem('zellamart_user', JSON.stringify({
        ...this.user,
        uid: this.userId,
      }));

      this.isEditingAddress = false;
      this.editingAddress = null;
      this.newAddress = {};
      await this.presentToast('Address saved successfully!', 'success');
    } catch (error: any) {
      console.error('Address save error:', error);
      await this.presentToast(error.message || 'Failed to save address', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  // Delete address
  async deleteAddress(address: any) {
    const alert = await this.alertController.create({
      header: 'Delete Address',
      message: 'Are you sure you want to delete this address?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: async () => {
            const loading = await this.loadingController.create({
              message: 'Deleting address...',
              spinner: 'crescent',
            });
            await loading.present();

            try {
              this.addresses = this.addresses.filter(addr => addr !== address);
              
              // Update in Supabase
              await this.supabaseService.updateAddresses(this.userId!, this.addresses);

              // Update local user object
              this.user.addresses = this.addresses;
              localStorage.setItem('zellamart_user', JSON.stringify({
                ...this.user,
                uid: this.userId,
              }));

              await this.presentToast('Address deleted successfully!', 'success');
            } catch (error: any) {
              console.error('Address delete error:', error);
              await this.presentToast(error.message || 'Failed to delete address', 'danger');
            } finally {
              await loading.dismiss();
            }
          }
        }
      ]
    });
    await alert.present();
  }

  // Set default address
  async setDefaultAddress(address: any) {
    const loading = await this.loadingController.create({
      message: 'Setting default address...',
      spinner: 'crescent',
    });
    await loading.present();

    try {
      // Remove default from all addresses
      this.addresses.forEach(addr => addr.isDefault = false);
      
      // Set new default
      address.isDefault = true;

      // Update in Supabase
      await this.supabaseService.updateAddresses(this.userId!, this.addresses);

      // Update local user object
      this.user.addresses = this.addresses;
      localStorage.setItem('zellamart_user', JSON.stringify({
        ...this.user,
        uid: this.userId,
      }));

      await this.presentToast('Default address updated!', 'success');
    } catch (error: any) {
      console.error('Set default address error:', error);
      await this.presentToast(error.message || 'Failed to set default address', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  // Cancel address edit
  cancelAddressEdit() {
    this.isEditingAddress = false;
    this.editingAddress = null;
    this.newAddress = {};
  }

  // Delete account
  async deleteAccount() {
    const alert = await this.alertController.create({
      header: 'Delete Account',
      message: 'Are you sure you want to delete your account? This action cannot be undone.',
      inputs: [
        {
          name: 'confirmText',
          type: 'text',
          placeholder: 'Type "DELETE" to confirm'
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete Account',
          role: 'destructive',
          handler: async (data) => {
            if (data.confirmText !== 'DELETE') {
              await this.presentToast('Please type "DELETE" to confirm', 'warning');
              return false;
            }

            const loading = await this.loadingController.create({
              message: 'Deleting account...',
              spinner: 'crescent',
            });
            await loading.present();

            try {
              // Delete user from Supabase
              const { error } = await this.supabaseService.supabaseClient
                .from('users')
                .delete()
                .eq('id', this.userId!);

              if (error) throw error;

              // Clear local storage
              localStorage.removeItem('zellamart_user');
              localStorage.removeItem('zellamart_cart');

              // Logout from Supabase Auth
              await this.supabaseService.logoutUser();

              await this.presentToast('Account deleted successfully', 'success');
              
              // Navigate to login
              this.router.navigate(['/auth/login']);
            } catch (error: any) {
              console.error('Account delete error:', error);
              await this.presentToast(error.message || 'Failed to delete account', 'danger');
            } finally {
              await loading.dismiss();
            }
            return true;
          }
        }
      ]
    });
    await alert.present();
  }

  // Change password
  async changePassword() {
    const alert = await this.alertController.create({
      header: 'Change Password',
      inputs: [
        {
          name: 'currentPassword',
          type: 'password',
          placeholder: 'Current Password'
        },
        {
          name: 'newPassword',
          type: 'password',
          placeholder: 'New Password'
        },
        {
          name: 'confirmPassword',
          type: 'password',
          placeholder: 'Confirm New Password'
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Change Password',
          handler: async (data) => {
            if (data.newPassword !== data.confirmPassword) {
              await this.presentToast('New passwords do not match', 'warning');
              return false;
            }

            if (data.newPassword.length < 6) {
              await this.presentToast('Password must be at least 6 characters', 'warning');
              return false;
            }

            const loading = await this.loadingController.create({
              message: 'Changing password...',
              spinner: 'crescent',
            });
            await loading.present();

            try {
              // Update password in Supabase Auth
              const { error } = await this.supabaseService.supabaseClient.auth.updateUser({
                password: data.newPassword
              });

              if (error) throw error;

              await this.presentToast('Password changed successfully!', 'success');
            } catch (error: any) {
              console.error('Password change error:', error);
              await this.presentToast(error.message || 'Failed to change password', 'danger');
            } finally {
              await loading.dismiss();
            }
            return true;
          }
        }
      ]
    });
    await alert.present();
  }

  // Show account options
  async showAccountOptions() {
    const alert = await this.alertController.create({
      header: 'Account Options',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete Account',
          role: 'destructive',
          handler: () => this.deleteAccount()
        }
      ]
    });
    await alert.present();
  }

  // 
  goToOrders() {
    this.router.navigate(['/orders-for-buyer']);
  }

  goToWishlist() {
    this.router.navigate(['/wishlist']);
  }

  goToTransactions() {
    this.router.navigate(['/transactions']);
  }

  goToSales() {
    this.router.navigate(['/sales']);
  }

  goToSettings() {
    this.router.navigate(['/settings']);
  }

  // Logout
  async logout() {
    const alert = await this.alertController.create({
      header: 'Logout',
      message: 'Are you sure you want to logout?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Logout',
          handler: async () => {
            await this.supabaseService.logoutUser();
            localStorage.removeItem('zellamart_user');
            localStorage.removeItem('zellamart_cart');
            await this.presentToast('Logged out successfully', 'success');
            this.router.navigate(['/auth/login']);
          }
        }
      ]
    });
    await alert.present();
  }

  // Show toast message
  async presentToast(message: string, color: 'success' | 'danger' | 'warning') {
    const toast = await this.toastController.create({
      message,
      color,
      duration: 3000,
      position: 'top',
    });
    await toast.present();
  }
}
