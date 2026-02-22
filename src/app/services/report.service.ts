import { Injectable } from '@angular/core';
import { SaleService } from './sale.service';
import { ExpenseService } from './expense.service';
import { SupabaseService } from './supabase.service';
import { ShopService } from './shop.service';

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  constructor(
    private saleService: SaleService,
    private expenseService: ExpenseService,
    private supabaseService: SupabaseService,
    private shopService: ShopService
  ) {}

  async getDailyReport(date: string): Promise<any> {
    const sales = await this.saleService.getSalesByDate(date);
    const expenses = await this.expenseService.getExpensesByDate(date);
    
    const totalSales = sales.reduce((sum, s) => sum + s.total_amount, 0);
    const totalProfit = sales.reduce((sum, s) => sum + (s.profit || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netEarnings = totalProfit - totalExpenses;

    return {
      date,
      totalSales,
      totalProfit,
      totalExpenses,
      netEarnings,
      salesCount: sales.length,
      expensesCount: expenses.length
    };
  }

  async getMonthlyReport(year: number, month: number): Promise<any> {
    const sales = await this.saleService.getSalesByMonth(year, month);
    const expenses = await this.expenseService.getExpensesByMonth(year, month);
    
    const totalSales = sales.reduce((sum, s) => sum + s.total_amount, 0);
    const totalProfit = sales.reduce((sum, s) => sum + (s.profit || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netEarnings = totalProfit - totalExpenses;

    // Calculate loss days
    const dailyReports = await this.getDailyReportsForMonth(year, month);
    const lossDays = dailyReports.filter(d => d.netEarnings < 0).length;

    return {
      year,
      month,
      totalSales,
      totalProfit,
      totalExpenses,
      netEarnings,
      salesCount: sales.length,
      lossDays
    };
  }

  async getDailyReportsForMonth(year: number, month: number): Promise<any[]> {
    const daysInMonth = new Date(year, month, 0).getDate();
    const reports = [];
    
    for (let day = 1; day <= daysInMonth; day++) {
      const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      reports.push(await this.getDailyReport(date));
    }
    
    return reports;
  }

  async getBestSellingProducts(limit: number = 10): Promise<any[]> {
    const shopId = this.shopService.getActiveShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('sale_items')
        .select('product_id, quantity, total, products(name, barcode)')
        .eq('shop_id', shopId)
    );
    if (error || !data) return [];
    const map = new Map<number, any>();
    data.forEach((row: any) => {
      const existing = map.get(row.product_id) || {
        id: row.product_id,
        name: row.products?.name || '',
        barcode: row.products?.barcode || null,
        total_sold: 0,
        total_revenue: 0
      };
      existing.total_sold += row.quantity || 0;
      existing.total_revenue += row.total || 0;
      map.set(row.product_id, existing);
    });
    return Array.from(map.values())
      .sort((a, b) => b.total_sold - a.total_sold)
      .slice(0, limit);
  }

  async getDeadStock(): Promise<any[]> {
    const shopId = this.shopService.getActiveShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client.from('products').select('*, sale_items(count)').eq('shop_id', shopId)
    );
    if (error || !data) return [];
    return data.filter((row: any) => (row.sale_items?.[0]?.count || 0) === 0 && row.stock_quantity > 0);
  }

  async getLowStockReport(threshold: number = 10): Promise<any[]> {
    const shopId = this.shopService.getActiveShopId();
    if (!shopId) return [];
    const client = this.supabaseService.getClient();
    const { data, error } = await this.supabaseService.track(
      client
        .from('products')
        .select('*')
        .eq('shop_id', shopId)
        .lte('stock_quantity', threshold)
        .gt('stock_quantity', 0)
        .order('stock_quantity')
    );
    if (error) return [];
    return data;
  }
}

