import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ShopService } from './shop.service';
import { Expense } from '../models/expense.model';
import { getLocalTimestamp } from '../utils/datetime.util';

@Injectable({
  providedIn: 'root'
})
export class ExpenseService {
  constructor(
    private supabaseService: SupabaseService,
    private shopService: ShopService
  ) {}

  private getShopId(): string | null {
    return this.shopService.getActiveShopId();
  }

  async getAllExpenses(): Promise<Expense[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('expenses').select('*').eq('shop_id', shopId).order('date', { ascending: false }).order('created_at', { ascending: false })
    );
    if (error) return [];
    return data as Expense[];
  }

  async getExpensesByDate(date: string): Promise<Expense[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('expenses').select('*').eq('shop_id', shopId).eq('date', date).order('created_at', { ascending: false })
    );
    if (error) return [];
    return data as Expense[];
  }

  async getExpensesByMonth(year: number, month: number): Promise<Expense[]> {
    const shopId = this.getShopId();
    if (!shopId) return [];
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const nextMonth = new Date(year, month, 1);
    const endExclusive = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}-01`;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('expenses').select('*').eq('shop_id', shopId).gte('date', start).lt('date', endExclusive).order('date', { ascending: false })
    );
    if (error) return [];
    return data as Expense[];
  }

  async addExpense(expense: Expense): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const now = getLocalTimestamp();
    const { error } = await this.supabaseService.track(
      client.from('expenses').insert({
        shop_id: shopId,
        category: expense.category,
        amount: expense.amount,
        description: expense.description || null,
        date: expense.date,
        created_at: now
      })
    );
    return !error;
  }

  async updateExpense(id: number, expense: Expense): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const { error } = await this.supabaseService.track(
      client.from('expenses').update({
        category: expense.category,
        amount: expense.amount,
        description: expense.description || null,
        date: expense.date
      }).eq('shop_id', shopId).eq('id', id)
    );
    return !error;
  }

  async deleteExpense(id: number): Promise<boolean> {
    const shopId = this.getShopId();
    if (!shopId) return false;
    const client = this.supabaseService.getClient();
    const { error } = await this.supabaseService.track(
      client.from('expenses').delete().eq('shop_id', shopId).eq('id', id)
    );
    return !error;
  }

  async getTotalExpensesByDate(date: string): Promise<number> {
    const shopId = this.getShopId();
    if (!shopId) return 0;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('expenses').select('amount').eq('shop_id', shopId).eq('date', date)
    );
    if (error || !data) return 0;
    return data.reduce((sum: number, row: any) => sum + (row.amount || 0), 0);
  }

  async getTotalExpensesByMonth(year: number, month: number): Promise<number> {
    const shopId = this.getShopId();
    if (!shopId) return 0;
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const nextMonth = new Date(year, month, 1);
    const endExclusive = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}-01`;
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('expenses').select('amount').eq('shop_id', shopId).gte('date', start).lt('date', endExclusive)
    );
    if (error || !data) return 0;
    return data.reduce((sum: number, row: any) => sum + (row.amount || 0), 0);
  }
}

