import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { SupabaseService } from './supabase.service';

export interface ShopSummary {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  role: 'admin' | 'staff';
}

@Injectable({
  providedIn: 'root'
})
export class ShopService {
  private readonly activeShopIdKey = 'activeShopId';
  private readonly shopsSubject = new BehaviorSubject<ShopSummary[]>([]);
  private readonly activeShopIdSubject = new BehaviorSubject<string | null>(null);

  shops$ = this.shopsSubject.asObservable();
  activeShopId$ = this.activeShopIdSubject.asObservable();

  constructor(private supabaseService: SupabaseService) {
    const stored = localStorage.getItem(this.activeShopIdKey);
    if (stored) {
      this.activeShopIdSubject.next(stored);
    }
  }

  async loadUserShops() {
    const client = this.supabaseService.getClient();
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) {
      this.shopsSubject.next([]);
      return;
    }

    const { data, error } = await client
      .from('shop_users')
      .select('shop_id, role, shops(name, address, phone)')
      .eq('user_id', userData.user.id);

    if (error) {
      console.error('Error loading shops:', error);
      this.shopsSubject.next([]);
      return;
    }

    const shops = (data || []).map((row: any) => ({
      id: row.shop_id,
      name: row.shops?.name || 'Shop',
      address: row.shops?.address || null,
      phone: row.shops?.phone || null,
      role: row.role as 'admin' | 'staff'
    }));

    this.shopsSubject.next(shops);

    const active = this.activeShopIdSubject.value;
    const activeExists = active && shops.some(s => s.id === active);
    if ((!active || !activeExists) && shops.length > 0) {
      this.setActiveShop(shops[0].id);
    }
  }

  getActiveShopId(): string | null {
    return this.activeShopIdSubject.value;
  }

  getActiveShopRole(): 'admin' | 'staff' | null {
    const activeId = this.activeShopIdSubject.value;
    const shops = this.shopsSubject.value;
    const match = shops.find(s => s.id === activeId);
    return match ? match.role : null;
  }

  setActiveShop(shopId: string) {
    this.activeShopIdSubject.next(shopId);
    localStorage.setItem(this.activeShopIdKey, shopId);
  }

  getActiveShopSummary(): ShopSummary | null {
    const activeId = this.activeShopIdSubject.value;
    if (!activeId) return null;
    return this.shopsSubject.value.find(s => s.id === activeId) || null;
  }

  getShopsSnapshot(): ShopSummary[] {
    return this.shopsSubject.value;
  }

  async createShop(name: string, address?: string, phone?: string): Promise<{ success: boolean; error?: string }> {
    const client = this.supabaseService.getClient();
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { data, error } = await client
      .from('shops')
      .insert({
        name,
        address: address || null,
        phone: phone || null,
        owner_id: userData.user.id
      })
      .select('id')
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    const shopId = data.id;
    const { error: roleError } = await client
      .from('shop_users')
      .insert({ shop_id: shopId, user_id: userData.user.id, role: 'admin' });

    if (roleError) {
      return { success: false, error: roleError.message };
    }

    await client.from('settings').insert([
      { shop_id: shopId, key: 'shop_name', value: name },
      { shop_id: shopId, key: 'shop_address', value: address || '' },
      { shop_id: shopId, key: 'shop_phone', value: phone || '' },
      { shop_id: shopId, key: 'currency', value: 'PKR' },
      { shop_id: shopId, key: 'tax_enabled', value: '0' },
      { shop_id: shopId, key: 'tax_rate', value: '0' },
      { shop_id: shopId, key: 'admin_email', value: '' }
    ]);

    await this.loadUserShops();
    this.setActiveShop(shopId);
    return { success: true };
  }
}
