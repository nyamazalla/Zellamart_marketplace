import { TestBed } from '@angular/core/testing';

import { IonicAuthenticationService } from './ionic-authentication.service';

describe('IonicAuthentication', () => {
  let service: IonicAuthenticationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(IonicAuthenticationService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
