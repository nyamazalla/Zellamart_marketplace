import { Injectable, inject } from '@angular/core';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { initializeApp } from 'firebase/app';
import { environment } from '../../environments/environment';
import {
  Firestore,
  doc,
  setDoc
} from '@angular/fire/firestore';
import { 
  getStorage, 
  ref, 
  uploadBytes, 
  getDownloadURL, 
  uploadBytesResumable
} from 'firebase/storage';
import { ErrorHandlerService } from '../services/error-handler.service';

const app = initializeApp(environment.firebaseConfig);
const auth = getAuth(app);
// const storage = getStorage(app);

@Injectable({
  providedIn: 'root',
})
export class IonicAuthenticationService {
  private firestore: Firestore = inject(Firestore);
  private storage = getStorage(app);

  constructor(private errorHandler: ErrorHandlerService) {}

  loginFireauth(value: { email: string; password: string }): Promise<any> {
    return signInWithEmailAndPassword(auth, value.email, value.password)
      .catch(error => {
        this.errorHandler.handleFirebaseError(error, 'User Login');
        throw error;
      });
  }

  async userRegistration(value: {
    name: string;
    email: string;
    password: string;
    contact: string;
    location: string;
    profileImage?: File; // optional image
  }): Promise<any> {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, value.email, value.password);
      const uid = userCredential.user.uid;

       // Upload profile image if provided
       let profileImageUrl = '';
       if (value.profileImage) {
         profileImageUrl = await this.uploadImage(value.profileImage, 'profile_images');
       }

      const userData = {
        uid,
        name: value.name,
        email: value.email,
        contact: value.contact,
        location: value.location,
        verivied: false,
        profileImageUrl,
        // profileImage: value.profileImage,
        createdAt: new Date().toISOString()
      };

      await setDoc(doc(this.firestore, 'users', uid), userData);

      return userCredential;
    } catch (error) {
      this.errorHandler.handleFirebaseError(error, 'User Registration');
      throw error;
    }
  }

  async uploadImageWRONG(file: File, folder: string = 'uploads'): Promise<string> {
    const storageRef = ref(this.storage, `${folder}/${file.name}`);
    await uploadBytes(storageRef, file);
    const url = await getDownloadURL(storageRef);
    return url; // returns public download URL
  }
  
  // Upload image to Firebase Storage
  async uploadImage3(file: File, folder: string = 'uploads'): Promise<string> {
    try {
      const uniqueName = `${Date.now()}_${file.name}`;
      const storageRef = ref(this.storage, `${folder}/${uniqueName}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      return url; // public download URL
    } catch (error) {
      console.error('Error uploading image:', error);
      throw error;
    }
  }

  async uploadImage(file: File, folder: string = 'uploads'): Promise<string> {
    try {
      const uniqueName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${file.name}`;
      const storageRef = ref(this.storage, `${folder}/${uniqueName}`);
      
      // Use uploadBytes for better CORS compatibility
      const snapshot = await uploadBytes(storageRef, file);
      const url = await getDownloadURL(snapshot.ref);
      
      console.log('Image uploaded successfully:', url);
      return url;
    } catch (error: any) {
      this.errorHandler.handleFirebaseError(error, 'Image Upload');
      throw new Error(`Failed to upload image: ${error.message}`);
    }
  }
  

  getCurrentUser(): Promise<User | null> {
    return new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        unsubscribe();
        resolve(user);
      });
    });
  }
}
