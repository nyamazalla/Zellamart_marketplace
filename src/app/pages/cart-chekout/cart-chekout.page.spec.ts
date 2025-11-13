import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CartChekoutPage } from './cart-chekout.page';

describe('CartChekoutPage', () => {
  let component: CartChekoutPage;
  let fixture: ComponentFixture<CartChekoutPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CartChekoutPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
