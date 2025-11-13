import { Component, Input, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CartItem } from '../../models/user.model';

export interface PaymentConfirmationModalData {
  items: CartItem[];
  total: number;
  vendorName: string;
  vendorNumber: string;
  orderId: string;
}

export interface PaymentConfirmationResult {
  confirmed: boolean;
  pin?: string;
}

@Component({
  selector: 'app-payment-confirmation-modal',
  templateUrl: './payment-confirmation-modal.component.html',
  styleUrls: ['./payment-confirmation-modal.component.scss'],
  standalone: false,
})
export class PaymentConfirmationModalComponent implements OnInit {
  @Input() data!: PaymentConfirmationModalData;
  
  pinForm: FormGroup;
  pinValue: string = '';
  
  constructor(
    private modalController: ModalController,
    private formBuilder: FormBuilder
  ) {
    this.pinForm = this.formBuilder.group({
      pin: ['', [Validators.required, Validators.pattern(/^\d{4}$/)]]
    });
  }

  ngOnInit() {
    // Focus on PIN input when modal opens
    setTimeout(() => {
      const pinInput = document.querySelector('ion-input[formControlName="pin"]') as HTMLElement;
      if (pinInput) {
        pinInput.focus();
      }
    }, 300);
  }

  get itemCount(): number {
    return this.data.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  get itemsList(): CartItem[] {
    return this.data.items;
  }

  onPinInput(event: any) {
    const value = event.target.value.replace(/\D/g, ''); // Remove non-digits
    if (value.length <= 4) {
      this.pinForm.patchValue({ pin: value });
      this.pinValue = value;
    }
  }

  async confirmPayment() {
    if (this.pinForm.valid && this.pinForm.value.pin.length === 4) {
      await this.modalController.dismiss({
        confirmed: true,
        pin: this.pinForm.value.pin
      } as PaymentConfirmationResult);
    }
  }

  async cancelPayment() {
    await this.modalController.dismiss({
      confirmed: false
    } as PaymentConfirmationResult);
  }

  get isFormValid(): boolean {
    return this.pinForm.valid && this.pinForm.value.pin.length === 4;
  }
}

