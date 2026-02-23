import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SaleService } from '../../services/sale.service';
import { SettingsService } from '../../services/settings.service';

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './invoices.component.html',
  styleUrl: './invoices.component.scss'
})
export class InvoicesComponent implements OnInit {
  sales: any[] = [];
  loading = false;
  startDate = '';
  endDate = '';
  shopName = 'I Phone Muzaffarabad';
  shopAddress = 'Naya Muhallah Madina Market Muzaffarabad';
  shopPhone = '0347-5881129';
  currency = 'PKR';

  showDetails = false;
  selectedSale: any = null;
  saleItems: any[] = [];

  constructor(
    private saleService: SaleService,
    private settingsService: SettingsService
  ) {}

  async ngOnInit() {
    const today = this.getLocalDateString();
    this.startDate = today;
    this.endDate = today;
    await this.loadShopSettings();
    await this.loadSales();
  }

  async loadShopSettings() {
    try {
      this.shopName = await this.settingsService.getShopName();
      this.shopAddress = await this.settingsService.getShopAddress();
      this.shopPhone = await this.settingsService.getShopPhone();
      this.currency = await this.settingsService.getCurrency();
    } catch (error) {
      console.error('Error loading shop settings:', error);
    }
  }

  async loadSales() {
    if (!this.startDate || !this.endDate) {
      return;
    }
    if (this.endDate < this.startDate) {
      alert('End date must be on or after start date');
      return;
    }
    this.loading = true;
    try {
      this.sales = await this.saleService.getSalesWithCustomerByDateRange(
        this.startDate,
        this.endDate
      );
    } catch (error) {
      console.error('Error loading invoices:', error);
      this.sales = [];
    } finally {
      this.loading = false;
    }
  }

  async openDetails(sale: any) {
    this.selectedSale = sale;
    this.saleItems = await this.saleService.getSaleItems(sale.id);
    this.showDetails = true;
  }

  closeDetails() {
    this.showDetails = false;
    this.selectedSale = null;
    this.saleItems = [];
  }

  formatCurrency(amount: number): string {
    return `${this.currency} ${amount.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  printInvoice() {
    window.print();
  }

  private getLocalDateString(): string {
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
  }
}
