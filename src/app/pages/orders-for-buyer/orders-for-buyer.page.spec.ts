import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OrdersForBuyerPage } from './orders-for-buyer.page';

describe('OrdersForBuyerPage', () => {
  let component: OrdersForBuyerPage;
  let fixture: ComponentFixture<OrdersForBuyerPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(OrdersForBuyerPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

