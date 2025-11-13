import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-vendors',
  templateUrl: './vendors.page.html',
  styleUrls: ['./vendors.page.scss'],
  standalone: false,
})
export class VendorsPage {
  vendors = [
    {
      id: 1,
      firstName: 'Lerato',
      lastName: 'Molefe',
      mobile: '+266 50000001',
      location: 'Maseru, Lesotho',
      businessName: 'Lerato Fashion',
      businessType: 'Clothing',
      image: 'https://randomuser.me/api/portraits/women/1.jpg',
      verified: true,
      products: [
        { name: 'African Print Dress', price: 'M350' },
        { name: 'Headwrap', price: 'M50' },
      ],
    },
    {
      id: 2,
      firstName: 'Thabo',
      lastName: 'Nkune',
      mobile: '+266 50000002',
      location: 'Teyateyaneng, Lesotho',
      businessName: '',
      businessType: 'Various',
      image: 'https://randomuser.me/api/portraits/men/2.jpg',
      verified: false,
      products: [
        { name: 'Second-hand Shoes', price: 'M120' },
        { name: 'School Bags', price: 'M200' },
      ],
    },
    // ... add more vendors
  ];

  constructor(private router: Router) {}

  igoToVendorDetails(vendor: any) {
    this.router.navigate(['/vendor-details', vendor.id], { state: { vendor } });
  }

  goToVendorDetails(vendor: any) {
    this.router.navigate(['/vendor-details', vendor.id], { state: { vendor } });
  }
  

  seeAllVendors() {
    this.router.navigate(['/all-vendors']);
  }

}
