import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SignupGroup2Page } from './signup-group2.page';

describe('SignupGroup2Page', () => {
  let component: SignupGroup2Page;
  let fixture: ComponentFixture<SignupGroup2Page>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SignupGroup2Page);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
