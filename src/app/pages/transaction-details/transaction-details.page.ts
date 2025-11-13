import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { FirebaseService } from '../../services/firebase.service';

@Component({
  selector: 'app-transaction-details',
  templateUrl: './transaction-details.page.html',
  styleUrls: ['./transaction-details.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule]
})
export class TransactionDetailsPage implements OnInit {
  tx: any = null;

  constructor(private route: ActivatedRoute, private firebaseService: FirebaseService) {}

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    // transactions are in collection 'transactions'
    const list = await this.firebaseService.getTransactions('', 'buyer');
    this.tx = list.find(t => t.id === id) || null;
  }
}


