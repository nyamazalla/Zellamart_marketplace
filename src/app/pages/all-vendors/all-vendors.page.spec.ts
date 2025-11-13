import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AllVendorsPage } from './all-vendors.page';

describe('AllVendorsPage', () => {
  let component: AllVendorsPage;
  let fixture: ComponentFixture<AllVendorsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AllVendorsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
