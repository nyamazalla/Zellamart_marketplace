import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { FirebaseService } from '../../services/firebase.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-transactions',
  templateUrl: './transactions.page.html',
  styleUrls: ['./transactions.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule]
})
export class TransactionsPage implements OnInit {
  transactions: any[] = [];
  userId: string = '';
  userRole: 'vendor' | 'buyer' = 'buyer';

  constructor(private firebaseService: FirebaseService, private router: Router) {}

  async ngOnInit() {
    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.userId = user.uid;
      this.userRole = (user.role || 'buyer') as 'vendor' | 'buyer';
    }
    await this.loadTransactions();
  }

  async loadTransactions() {
    if (!this.userId) return;
    const list = await this.firebaseService.getTransactions(this.userId, this.userRole);
    this.transactions = list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  }

  viewDetails(id: string) {
    this.router.navigate(['/transaction-details', id]);
  }
}


