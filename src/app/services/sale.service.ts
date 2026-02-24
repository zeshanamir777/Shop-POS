import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ShopService } from './shop.service';
import { Sale, SaleItem, CartItem } from '../models/sale.model';
import { getLocalTimestamp } from '../utils/datetime.util';

@Injectable({
  providedIn: 'root'
})
export class SaleService {
  constructor(
    private supabaseService: SupabaseService,
    private shopService: ShopService
  ) {}

  private getShopId(): string | null {
    return this.shopService.getActiveShopId();
  }

  async createSale(sale: Sale, items: SaleItem[]): Promise<boolean> {
    try {
      const shopId = this.getShopId();
      if (!shopId) return false;
      const client = this.supabaseService.getClient();
      const now = getLocalTimestamp();

      const { data: saleData, error: saleError } = await this.supabaseService.track(
        client
          .from('sales')
          .insert({
            shop_id: shopId,
            invoice_number: sale.invoice_number,
            customer_id: sale.customer_id || null,
            total_amount: sale.total_amount,
            discount: sale.discount || 0,
            payment_method: sale.payment_method,
            profit: sale.profit || 0,
            created_at: now
          })
          .select('id')
          .single()
      );

      if (saleError || !saleData) return false;
      const saleId = saleData.id;

      const saleItems = items.map(item => ({
        shop_id: shopId,
        sale_id: saleId,
        product_id: item.product_id,
        quantity: item.quantity,
        price: item.price,
        total: item.total,
        profit: item.profit || 0,
        created_at: now
      }));

      const { error: itemsError } = await this.supabaseService.track(
        client.from('sale_items').insert(saleItems)
      );
      if (itemsError) return false;

      for (const item of items) {
        const { data: prod, error: prodError } = await this.supabaseService.track(
          client.from('products').select('stock_quantity').eq('shop_id', shopId).eq('id', item.product_id).single()
        );
        if (prodError || !prod) continue;
        const newQty = (prod.stock_quantity || 0) - item.quantity;
        await this.supabaseService.track(
          client.from('products').update({ stock_quantity: newQty, updated_at: getLocalTimestamp() }).eq('shop_id', shopId).eq('id', item.product_id)
        );
      }

      return true;
    } catch (error) {
      console.error('Create sale error:', error);
      return false;
    }
  }

  generateInvoiceNumber(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `INV-${year}${month}${day}-${random}`;
  }

  async getSalesByDate(date: string): Promise<Sale[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const start = `${date}T00:00:00`;
    const end = `${date}T23:59:59`;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('sales')
        .select('*')
        .eq('shop_id', shopId)
        .gte('created_at', start)
        .lte('created_at', end)
        .order('created_at', { ascending: false })
    );
    if (error) return [];
    return data as Sale[];
  }

  async getSalesByMonth(year: number, month: number): Promise<Sale[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0)).toISOString();
    const nextMonthStart = new Date(Date.UTC(year, month, 1, 0, 0, 0)).toISOString();
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('sales')
        .select('*')
        .eq('shop_id', shopId)
        .gte('created_at', start)
        .lt('created_at', nextMonthStart)
        .order('created_at', { ascending: false })
    );
    if (error) return [];
    return data as Sale[];
  }

  async getSalesWithCustomerByDateRange(startDate: string, endDate: string): Promise<any[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const start = `${startDate}T00:00:00`;
    const end = `${endDate}T23:59:59`;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('sales')
        .select('*, customers(name), sale_items(count)')
        .eq('shop_id', shopId)
        .gte('created_at', start)
        .lte('created_at', end)
        .order('created_at', { ascending: false })
    );
    if (error || !data) return [];
    return data.map((row: any) => ({
      ...row,
      customer_name: row.customers?.name || null,
      item_count: row.sale_items?.[0]?.count || 0
    }));
  }

  async getSaleById(id: number): Promise<Sale | null> {
    const shopId = this.getShopId();
    if (!shopId) return null;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('sales').select('*').eq('shop_id', shopId).eq('id', id).single()
    );
    if (error) return null;
    return data as Sale;
  }

  async getSaleItems(saleId: number): Promise<SaleItem[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('sale_items')
        .select('*, products(name, barcode)')
        .eq('shop_id', shopId)
        .eq('sale_id', saleId)
    );
    if (error || !data) return [];
    return data.map((row: any) => ({
      ...row,
      product_name: row.products?.name || '',
      barcode: row.products?.barcode || null
    })) as SaleItem[];
  }

  async getLastSale(): Promise<Sale | null> {
    const shopId = this.getShopId();
    if (!shopId) return null;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('sales').select('*').eq('shop_id', shopId).order('id', { ascending: false }).limit(1)
    );
    if (error || !data || data.length === 0) return null;
    return data[0] as Sale;
  }

  calculateProfit(cartItems: CartItem[]): number {
    return cartItems.reduce((total, item) => total + item.profit, 0);
  }
}

