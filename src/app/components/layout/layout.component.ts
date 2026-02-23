import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { SettingsService } from '../../services/settings.service';
import { ShopService, ShopSummary } from '../../services/shop.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss'
})
export class LayoutComponent {
  shopName = 'Mobile Shop';
  currentUser: any;
  activeRoute = '';
  logoError = false;
  isCollapsed = false;
  shops: ShopSummary[] = [];
  activeShopId: string | null = null;

  menuItems = [
    { path: '/dashboard', icon: '📊', label: 'Dashboard' },
    { path: '/pos', icon: '🛒', label: 'POS Billing' },
    { path: '/products', icon: '📦', label: 'Products' },
    { path: '/customers', icon: '👥', label: 'Customers' },
    { path: '/expenses', icon: '💰', label: 'Expenses' },
    { path: '/invoices', icon: 'INV', label: 'Invoices' },
    { path: '/reports', icon: '📈', label: 'Reports' }
  ];

  constructor(
    private authService: AuthService,
    private settingsService: SettingsService,
    private shopService: ShopService,
    private router: Router
  ) {
    this.currentUser = this.authService.getCurrentUser();
    this.loadShopName();
    this.router.events.subscribe(() => {
      this.activeRoute = this.router.url;
    });
    this.shopService.shops$.subscribe(shops => {
      this.shops = shops;
      this.updateMenu();
    });
    this.shopService.activeShopId$.subscribe(id => {
      this.activeShopId = id;
      this.loadShopName();
      this.updateMenu();
    });
  }

  async loadShopName() {
    try {
      const active = this.shopService.getActiveShopSummary();
      if (active?.name) {
        this.shopName = active.name;
      } else {
        this.shopName = await this.settingsService.getShopName();
      }
    } catch (error) {
      this.shopName = await this.settingsService.getShopName();
    }
  }

  logout() {
    this.authService.logout();
  }

  isActive(path: string): boolean {
    return this.activeRoute === path || this.activeRoute.startsWith(path + '/');
  }

  onLogoError() {
    this.logoError = true;
  }

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
  }

  onShopChange(shopId: string) {
    this.shopService.setActiveShop(shopId);
    this.router.navigate(['/dashboard'], {
      queryParams: { shop: shopId, t: Date.now() }
    });
  }

  private updateMenu() {
    const base = [
      { path: '/dashboard', icon: '📊', label: 'Dashboard' },
      { path: '/pos', icon: '🛒', label: 'POS Billing' },
      { path: '/products', icon: '📦', label: 'Products' },
      { path: '/customers', icon: '👥', label: 'Customers' },
      { path: '/expenses', icon: '💰', label: 'Expenses' },
      { path: '/invoices', icon: 'INV', label: 'Invoices' },
      { path: '/reports', icon: '📈', label: 'Reports' }
    ];
    const activeId = this.shopService.getActiveShopId();
    const activeExists = activeId ? this.shops.some(s => s.id === activeId) : false;
    const anyAdmin = this.shops.some(s => s.role === 'admin');
    if (anyAdmin || !activeId || !activeExists) {
      base.push({ path: '/settings', icon: '⚙️', label: 'Settings' });
    }
    this.menuItems = base;
  }
}
