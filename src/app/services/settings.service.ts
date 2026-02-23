import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ShopService } from './shop.service';

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  constructor(
    private supabaseService: SupabaseService,
    private shopService: ShopService
  ) {}

  private getShopId(): string | null {
    return this.shopService.getActiveShopId();
  }

  async getSetting(key: string): Promise<string | null> {
    const shopId = this.getShopId();
    if (!shopId) return null;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('settings')
        .select('value')
        .eq('shop_id', shopId)
        .eq('key', key)
        .single()
    );
    if (error) return null;
    return data?.value ?? null;
  }

  async setSetting(key: string, value: string): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const { error } = await this.supabaseService.track(
      client.from('settings').upsert({
        shop_id: shopId,
        key,
        value
      }, { onConflict: 'shop_id,key' })
    );
    return !error;
  }

  async getAllSettings(): Promise<Record<string, string>> {
    const shopId = this.getShopId();
    if (!shopId) return {};
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('settings')
        .select('key, value')
        .eq('shop_id', shopId)
    );
    if (error || !data) return {};
    const settings: Record<string, string> = {};
    data.forEach((row: any) => {
      settings[row.key] = row.value;
    });
    return settings;
  }

  async getShopName(): Promise<string> {
    return (await this.getSetting('shop_name')) || 'Mobile Shop';
  }

  async getShopAddress(): Promise<string> {
    return (await this.getSetting('shop_address')) || '';
  }

  async getShopPhone(): Promise<string> {
    return (await this.getSetting('shop_phone')) || '';
  }

  async getCurrency(): Promise<string> {
    return (await this.getSetting('currency')) || 'PKR';
  }

  async isTaxEnabled(): Promise<boolean> {
    const value = await this.getSetting('tax_enabled');
    return value === '1';
  }

  async getTaxRate(): Promise<number> {
    const value = await this.getSetting('tax_rate');
    return value ? parseFloat(value) : 0;
  }

  async getAdminEmail(): Promise<string> {
    return (await this.getSetting('admin_email')) || '';
  }
}
