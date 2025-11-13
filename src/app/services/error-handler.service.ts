import { Injectable } from '@angular/core';
import { ToastController, AlertController } from '@ionic/angular';

export interface ErrorInfo {
  code?: string;
  message: string;
  details?: any;
  timestamp: Date;
  source: string;
}

@Injectable({
  providedIn: 'root'
})
export class ErrorHandlerService {
  private errorLog: ErrorInfo[] = [];

  constructor(
    private toastController: ToastController,
    private alertController: AlertController
  ) {}

  // Handle Firebase errors
  handleFirebaseError(error: any, context: string = 'Firebase operation'): void {
    console.error(`Firebase Error in ${context}:`, error);
    
    let userMessage = 'An unexpected error occurred. Please try again.';
    let shouldShowAlert = false;

    if (error.code) {
      switch (error.code) {
        case 'auth/user-not-found':
          userMessage = 'User account not found. Please check your credentials.';
          break;
        case 'auth/wrong-password':
          userMessage = 'Incorrect password. Please try again.';
          break;
        case 'auth/email-already-in-use':
          userMessage = 'This email is already registered. Please use a different email.';
          break;
        case 'auth/weak-password':
          userMessage = 'Password is too weak. Please choose a stronger password.';
          break;
        case 'auth/invalid-email':
          userMessage = 'Please enter a valid email address.';
          break;
        case 'auth/too-many-requests':
          userMessage = 'Too many failed attempts. Please try again later.';
          break;
        case 'storage/unauthorized':
          userMessage = 'You do not have permission to upload files.';
          shouldShowAlert = true;
          break;
        case 'storage/canceled':
          userMessage = 'File upload was canceled.';
          break;
        case 'storage/unknown':
          userMessage = 'An unknown error occurred during file upload.';
          shouldShowAlert = true;
          break;
        case 'storage/invalid-format':
          userMessage = 'Invalid file format. Please upload a valid image file.';
          break;
        case 'storage/invalid-checksum':
          userMessage = 'File upload failed due to corruption. Please try again.';
          break;
        case 'firestore/permission-denied':
          userMessage = 'You do not have permission to perform this action.';
          shouldShowAlert = true;
          break;
        case 'firestore/unavailable':
          userMessage = 'Service is temporarily unavailable. Please try again later.';
          shouldShowAlert = true;
          break;
        case 'firestore/deadline-exceeded':
          userMessage = 'Request timed out. Please check your connection and try again.';
          shouldShowAlert = true;
          break;
        default:
          if (error.code.startsWith('auth/')) {
            userMessage = 'Authentication error. Please check your credentials.';
          } else if (error.code.startsWith('storage/')) {
            userMessage = 'File upload error. Please try again.';
          } else if (error.code.startsWith('firestore/')) {
            userMessage = 'Database error. Please try again.';
          }
      }
    } else if (error.message) {
      if (error.message.includes('network')) {
        userMessage = 'Network error. Please check your internet connection.';
        shouldShowAlert = true;
      } else if (error.message.includes('timeout')) {
        userMessage = 'Request timed out. Please try again.';
        shouldShowAlert = true;
      } else if (error.message.includes('CORS')) {
        userMessage = 'Connection error. Please refresh the page and try again.';
        shouldShowAlert = true;
      }
    }

    // Log the error
    this.logError({
      code: error.code,
      message: error.message || userMessage,
      details: error,
      timestamp: new Date(),
      source: context
    });

    // Show appropriate notification
    if (shouldShowAlert) {
      this.showErrorAlert(userMessage, context);
    } else {
      this.showErrorToast(userMessage);
    }
  }

  // Handle network errors
  handleNetworkError(error: any, context: string = 'Network operation'): void {
    console.error(`Network Error in ${context}:`, error);
    
    let userMessage = 'Network error. Please check your internet connection.';
    
    if (error.status === 0) {
      userMessage = 'No internet connection. Please check your network settings.';
    } else if (error.status >= 500) {
      userMessage = 'Server error. Please try again later.';
    } else if (error.status === 404) {
      userMessage = 'Requested resource not found.';
    } else if (error.status === 403) {
      userMessage = 'Access denied. Please check your permissions.';
    }

    this.logError({
      code: `HTTP_${error.status}`,
      message: error.message || userMessage,
      details: error,
      timestamp: new Date(),
      source: context
    });

    this.showErrorToast(userMessage);
  }

  // Handle general errors
  handleError(error: any, context: string = 'Application'): void {
    console.error(`Error in ${context}:`, error);
    
    const userMessage = error.message || 'An unexpected error occurred. Please try again.';
    
    this.logError({
      code: error.code,
      message: error.message || userMessage,
      details: error,
      timestamp: new Date(),
      source: context
    });

    this.showErrorToast(userMessage);
  }

  // Show error toast
  private async showErrorToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 4000,
      color: 'danger',
      position: 'top',
      buttons: [
        {
          text: 'Dismiss',
          role: 'cancel'
        }
      ]
    });
    await toast.present();
  }

  // Show error alert for critical errors
  private async showErrorAlert(message: string, context: string): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Error',
      subHeader: context,
      message,
      buttons: [
        {
          text: 'OK',
          role: 'cancel'
        },
        {
          text: 'Retry',
          handler: () => {
            // Could implement retry logic here
            console.log('Retry requested');
          }
        }
      ]
    });
    await alert.present();
  }

  // Log error for debugging
  private logError(errorInfo: ErrorInfo): void {
    this.errorLog.push(errorInfo);
    
    // Keep only last 100 errors
    if (this.errorLog.length > 100) {
      this.errorLog = this.errorLog.slice(-100);
    }
    
    // In production, you might want to send this to a logging service
    if (this.errorLog.length % 10 === 0) {
      console.log('Error log:', this.errorLog);
    }
  }

  // Get error log for debugging
  getErrorLog(): ErrorInfo[] {
    return [...this.errorLog];
  }

  // Clear error log
  clearErrorLog(): void {
    this.errorLog = [];
  }

  // Check if error is retryable
  isRetryableError(error: any): boolean {
    if (!error.code) return false;
    
    const retryableCodes = [
      'firestore/unavailable',
      'firestore/deadline-exceeded',
      'storage/unknown',
      'auth/too-many-requests'
    ];
    
    return retryableCodes.includes(error.code);
  }

  // Get retry delay based on error type
  getRetryDelay(error: any): number {
    if (!error.code) return 1000;
    
    switch (error.code) {
      case 'auth/too-many-requests':
        return 30000; // 30 seconds
      case 'firestore/deadline-exceeded':
        return 5000; // 5 seconds
      case 'firestore/unavailable':
        return 10000; // 10 seconds
      default:
        return 2000; // 2 seconds
    }
  }
}



