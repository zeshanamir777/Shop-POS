import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ShopService } from './shop.service';
import { Customer } from '../models/customer.model';
import { getLocalTimestamp } from '../utils/datetime.util';

@Injectable({
  providedIn: 'root'
})
export class CustomerService {
  constructor(
    private supabaseService: SupabaseService,
    private shopService: ShopService
  ) {}

  private getShopId(): string | null {
    return this.shopService.getActiveShopId();
  }

  async getAllCustomers(): Promise<Customer[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('customers').select('*').eq('shop_id', shopId).order('name')
    );
    if (error) return [];
    return data as Customer[];
  }

  async getCustomerById(id: number): Promise<Customer | null> {
    const shopId = this.getShopId();
    if (!shopId) return null;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('customers').select('*').eq('shop_id', shopId).eq('id', id).single()
    );
    if (error) return null;
    return data as Customer;
  }

  async addCustomer(customer: Customer): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const now = getLocalTimestamp();
    const { error } = await this.supabaseService.track(
      client.from('customers').insert({
        shop_id: shopId,
        name: customer.name,
        phone: customer.phone || null,
        credit_balance: customer.credit_balance || 0,
        created_at: now
      })
    );
    return !error;
  }

  async updateCustomer(id: number, customer: Customer): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const { error } = await this.supabaseService.track(
      client.from('customers').update({
        name: customer.name,
        phone: customer.phone || null,
        credit_balance: customer.credit_balance || 0
      }).eq('shop_id', shopId).eq('id', id)
    );
    return !error;
  }

  async deleteCustomer(id: number): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const { error } = await this.supabaseService.track(
      client.from('customers').delete().eq('shop_id', shopId).eq('id', id)
    );
    return !error;
  }

  async getCustomerPurchases(customerId: number): Promise<any[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('sales')
        .select('id, invoice_number, total_amount, created_at, sale_items(count)')
        .eq('shop_id', shopId)
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false })
    );
    if (error || !data) return [];
    return data.map((row: any) => ({
      ...row,
      item_count: row.sale_items?.[0]?.count || 0
    }));
  }
}

