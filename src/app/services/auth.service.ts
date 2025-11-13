import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { User, UserRole } from '../models/user.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  private isAuthenticatedSubject = new BehaviorSubject<boolean>(false);
  public isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  private mockUser: User = {
    id: 'aa036cba-5369-4bb3-9d3e-75ac24def60c',
    email: 'bern@zellamart.com',
    firstName: 'Bernard',
    lastName: 'Smith',
    displayName: 'Bernard Smith',
    avatar: 'https://i.pravatar.cc/150?img=12',
    phone: '+233123456789',
    dateOfBirth: new Date('1990-05-15'),
    gender: 'male',
    isEmailVerified: true,
    isPhoneVerified: true,
    isActive: true,
    role: 'customer',
    addresses: [
      {
        id: 'addr1',
        type: 'shipping',
        firstName: 'Bernard',
        lastName: 'Smith',
        street: '123 Main Street',
        city: 'Accra',
        state: 'Greater Accra',
        zipCode: 'GA-001',
        country: 'Ghana',
        phone: '+233123456789',
        isDefault: true
      }
    ],
    preferences: {
      language: 'en',
      currency: 'GHS',
      notifications: {
        email: true,
        push: true,
        sms: false,
        marketing: true
      },
      privacy: {
        profileVisibility: 'public',
        showEmail: false,
        showPhone: false
      },
      theme: 'light'
    },
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-15'),
    lastLoginAt: new Date()
  };

  constructor() {
    // Check if user is already logged in (from localStorage)
    this.checkAuthState();
  }

  private checkAuthState(): void {
    const savedUser = localStorage.getItem('zellamart_user');
    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);
        this.currentUserSubject.next(user);
        this.isAuthenticatedSubject.next(true);
      } catch (error) {
        console.error('Error loading user from storage:', error);
        this.logout();
      }
    }
  }

  login(email: string, password: string): Observable<{ success: boolean; message: string; user?: User }> {
    // Mock login - in real app, this would call Firebase Auth
    if (email === 'bern@zellamart.com' && password === 'password123') {
      this.currentUserSubject.next(this.mockUser);
      this.isAuthenticatedSubject.next(true);
      localStorage.setItem('zellamart_user', JSON.stringify(this.mockUser));
      return of({ success: true, message: 'Login successful', user: this.mockUser });
    } else {
      return of({ success: false, message: 'Invalid email or password' });
    }
  }

  register(userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }): Observable<{ success: boolean; message: string; user?: User }> {
    // Mock registration - in real app, this would call Firebase Auth
    const newUser: User = {
      id: 'user' + Date.now(),
      email: userData.email,
      firstName: userData.firstName,
      lastName: userData.lastName,
      displayName: `${userData.firstName} ${userData.lastName}`,
      phone: userData.phone,
      isEmailVerified: false,
      isPhoneVerified: false,
      isActive: true,
      role: 'customer',
      addresses: [],
      preferences: {
        language: 'en',
        currency: 'GHS',
        notifications: {
          email: true,
          push: true,
          sms: false,
          marketing: true
        },
        privacy: {
          profileVisibility: 'public',
          showEmail: false,
          showPhone: false
        },
        theme: 'light'
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.currentUserSubject.next(newUser);
    this.isAuthenticatedSubject.next(true);
    localStorage.setItem('zellamart_user', JSON.stringify(newUser));
    
    return of({ success: true, message: 'Registration successful', user: newUser });
  }

  logout(): Observable<boolean> {
    this.currentUserSubject.next(null);
    this.isAuthenticatedSubject.next(false);
    localStorage.removeItem('zellamart_user');
    localStorage.removeItem('zellamart_cart');
    return of(true);
  }

  getCurrentUser(): Observable<User | null> {
    return this.currentUser$;
  }

  isAuthenticated(): Observable<boolean> {
    return this.isAuthenticated$;
  }

  updateProfile(updates: Partial<User>): Observable<{ success: boolean; message: string; user?: User }> {
    const currentUser = this.currentUserSubject.value;
    if (!currentUser) {
      return of({ success: false, message: 'User not authenticated' });
    }

    const updatedUser = { ...currentUser, ...updates, updatedAt: new Date() };
    this.currentUserSubject.next(updatedUser);
    localStorage.setItem('zellamart_user', JSON.stringify(updatedUser));
    
    return of({ success: true, message: 'Profile updated successfully', user: updatedUser });
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{ success: boolean; message: string }> {
    // Mock password change - in real app, this would call Firebase Auth
    if (currentPassword === 'password123') {
      return of({ success: true, message: 'Password changed successfully' });
    } else {
      return of({ success: false, message: 'Current password is incorrect' });
    }
  }

  resetPassword(email: string): Observable<{ success: boolean; message: string }> {
    // Mock password reset - in real app, this would call Firebase Auth
    return of({ success: true, message: 'Password reset email sent' });
  }

  hasRole(role: UserRole): boolean {
    const currentUser = this.currentUserSubject.value;
    return currentUser?.role === role;
  }

  isVendor(): boolean {
    return this.hasRole('vendor') || this.hasRole('admin');
  }

  isAdmin(): boolean {
    return this.hasRole('admin');
  }
}
