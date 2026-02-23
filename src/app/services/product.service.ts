import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ShopService } from './shop.service';
import { Product } from '../models/product.model';
import { getLocalTimestamp } from '../utils/datetime.util';

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  constructor(
    private supabaseService: SupabaseService,
    private shopService: ShopService
  ) {}

  private getShopId(): string | null {
    return this.shopService.getActiveShopId();
  }

  async getAllProducts(): Promise<Product[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('products').select('*').eq('shop_id', shopId).order('name')
    );
    if (error) return [];
    return data as Product[];
  }

  async getProductById(id: number): Promise<Product | null> {
    const shopId = this.getShopId();
    if (!shopId) return null;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('products').select('*').eq('shop_id', shopId).eq('id', id).single()
    );
    if (error) return null;
    return data as Product;
  }

  async getProductByBarcode(barcode: string): Promise<Product | null> {
    const shopId = this.getShopId();
    if (!shopId) return null;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('products').select('*').eq('shop_id', shopId).eq('barcode', barcode).single()
    );
    if (error) return null;
    return data as Product;
  }

  async addProduct(product: Product): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const now = getLocalTimestamp();
    const { error } = await this.supabaseService.track(
      client.from('products').insert({
        shop_id: shopId,
        name: product.name,
        brand: product.brand || null,
        category: product.category || null,
        purchase_price: product.purchase_price,
        selling_price: product.selling_price,
        stock_quantity: product.stock_quantity || 0,
        barcode: product.barcode || null,
        created_at: now,
        updated_at: now
      })
    );
    return !error;
  }

  async updateProduct(id: number, product: Product): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const now = getLocalTimestamp();
    const { error } = await this.supabaseService.track(
      client.from('products').update({
        name: product.name,
        brand: product.brand || null,
        category: product.category || null,
        purchase_price: product.purchase_price,
        selling_price: product.selling_price,
        stock_quantity: product.stock_quantity,
        barcode: product.barcode || null,
        updated_at: now
      }).eq('shop_id', shopId).eq('id', id)
    );
    return !error;
  }

  async deleteProduct(id: number): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const { error } = await this.supabaseService.track(
      client.from('products').delete().eq('shop_id', shopId).eq('id', id)
    );
    return !error;
  }

  async updateStock(id: number, quantity: number): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('products').select('stock_quantity').eq('shop_id', shopId).eq('id', id).single()
    );
    if (error || !data) return false;
    const newQty = (data.stock_quantity || 0) - quantity;
    const now = getLocalTimestamp();
    const { error: updateError } = await this.supabaseService.track(
      client.from('products').update({ stock_quantity: newQty, updated_at: now }).eq('shop_id', shopId).eq('id', id)
    );
    return !updateError;
  }

  async getLowStockProducts(threshold: number = 10): Promise<Product[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('products').select('*').eq('shop_id', shopId).lte('stock_quantity', threshold).order('stock_quantity')
    );
    if (error) return [];
    return data as Product[];
  }

  async getOutOfStockProducts(): Promise<Product[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('products').select('*').eq('shop_id', shopId).eq('stock_quantity', 0).order('name')
    );
    if (error) return [];
    return data as Product[];
  }
}

