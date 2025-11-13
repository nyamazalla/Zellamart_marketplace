import { Component, Input, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { FormBuilder, FormGroup, FormControl, Validators } from '@angular/forms';

export interface ProductReportModalData {
  productName?: string;
  productId?: string;
  reportedUserId: string; // The vendor/user being reported
  defaultType?: 'warning' | 'report';
  userRole?: string; // User's role to determine if they can create warnings
}

export interface ProductReportResult {
  type: 'warning' | 'report';
  reason: string;
  confirmed: boolean;
}

@Component({
  selector: 'app-product-report-modal',
  templateUrl: './product-report-modal.component.html',
  styleUrls: ['./product-report-modal.component.scss'],
  standalone: false,
})
export class ProductReportModalComponent implements OnInit {
  @Input() data!: ProductReportModalData;
  
  reportForm: FormGroup;
  selectedReasonType: 'suggested' | 'custom' = 'suggested';
  
  // Suggested reasons based on type
  suggestedReasons = {
    report: [
      { value: 'Inappropriate content', icon: 'warning-outline', color: 'danger' },
      { value: 'Fake product', icon: 'close-circle-outline', color: 'danger' },
      { value: 'Spam', icon: 'spam-outline', color: 'warning' },
      { value: 'Misleading information', icon: 'information-circle-outline', color: 'warning' },
      { value: 'Counterfeit item', icon: 'shield-outline', color: 'danger' },
      { value: 'Scam or fraud', icon: 'ban-outline', color: 'danger' },
      { value: 'Offensive material', icon: 'flag-outline', color: 'danger' }
    ],
    warning: [
      { value: 'Quality concerns', icon: 'alert-circle-outline', color: 'warning' },
      { value: 'Price discrepancy', icon: 'cash-outline', color: 'warning' },
      { value: 'Delivery issues', icon: 'time-outline', color: 'warning' },
      { value: 'Product description mismatch', icon: 'document-text-outline', color: 'warning' },
      { value: 'Seller behavior', icon: 'people-outline', color: 'warning' },
      { value: 'Returns policy', icon: 'arrow-undo-outline', color: 'warning' }
    ]
  };

  constructor(
    private modalController: ModalController,
    private formBuilder: FormBuilder
  ) {
    this.reportForm = this.formBuilder.group({
      type: ['report', Validators.required],
      reason: ['', Validators.required]
    });
  }

  ngOnInit() {
    // Non-admin users can only create reports, not warnings
    if (!this.canCreateWarning) {
      // Force type to 'report' for non-admin users
      this.reportForm.patchValue({ type: 'report' });
      // Disable the type control for non-admin users
      this.reportForm.get('type')?.disable();
    } else {
      // Set default type for admin users
      const defaultType = this.data?.defaultType || 'report';
      this.reportForm.patchValue({ type: defaultType });
    }
    
    // Update suggested reasons when type changes (only for admin users)
    if (this.canCreateWarning) {
      this.reportForm.get('type')?.valueChanges.subscribe(type => {
        this.selectedReasonType = 'suggested';
        this.reportForm.patchValue({ reason: '' }, { emitEvent: false });
      });
    }
  }

  get currentSuggestedReasons() {
    const type = this.reportForm.get('type')?.value as 'report' | 'warning' || 'report';
    return this.suggestedReasons[type] || this.suggestedReasons.report;
  }

  get typeControl(): FormControl {
    return this.reportForm.get('type') as FormControl;
  }

  get reasonControl(): FormControl {
    return this.reportForm.get('reason') as FormControl;
  }

  selectSuggestedReason(reason: string) {
    this.reportForm.patchValue({ reason });
    this.selectedReasonType = 'suggested';
  }

  switchToCustom() {
    this.selectedReasonType = 'custom';
    this.reportForm.patchValue({ reason: '' });
  }

  switchToSuggested() {
    this.selectedReasonType = 'suggested';
    this.reportForm.patchValue({ reason: '' });
  }

  get isFormValid(): boolean {
    return this.reportForm.valid && !!this.reportForm.get('reason')?.value?.trim();
  }

  async submitReport() {
    if (!this.isFormValid) {
      return;
    }

    // Use getRawValue() to include disabled form fields (for non-admin users, type is disabled)
    const formValue = this.reportForm.getRawValue();
    // Ensure non-admin users can only submit reports, not warnings
    const reportType = !this.canCreateWarning ? 'report' : (formValue.type || 'report');
    
    await this.modalController.dismiss({
      confirmed: true,
      type: reportType as 'report' | 'warning',
      reason: formValue.reason.trim()
    } as ProductReportResult);
  }

  async cancel() {
    await this.modalController.dismiss({
      confirmed: false
    } as ProductReportResult);
  }

  get reportTypeIcon(): string {
    const type = this.reportForm.get('type')?.value || 'report';
    return type === 'warning' ? 'warning-outline' : 'flag-outline';
  }

  get reportTypeColor(): string {
    const type = this.reportForm.get('type')?.value || 'report';
    return type === 'warning' ? 'warning' : 'danger';
  }

  get isAdmin(): boolean {
    return this.data?.userRole === 'admin';
  }

  get canCreateWarning(): boolean {
    return this.isAdmin;
  }
}
