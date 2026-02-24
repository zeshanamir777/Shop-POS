import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SettingsService } from '../../services/settings.service';
import { DatabaseService } from '../../services/database.service';
import { AuthService } from '../../services/auth.service';
import { ShopService } from '../../services/shop.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss'
})
export class SettingsComponent implements OnInit {
  activeSection: 'shop-management' | 'shop-info' | 'backup' | 'users' = 'shop-management';
  shopName = '';
  shopAddress = '';
  shopPhone = '';
  currency = 'PKR';
  taxEnabled = false;
  taxRate = 0;
  adminEmail = '';
  users: any[] = [];
  newUserUsername = '';
  newUserPassword = '';
  userError = '';
  userSuccess = '';
  loadingUsers = false;
  creatingUser = false;
  editingUserId: string | null = null;
  editUsername = '';
  editPassword = '';
  shops: any[] = [];
  newShopName = '';
  newShopAddress = '';
  newShopPhone = '';
  shopError = '';
  creatingShop = false;
  loading = false;
  saving = false;

  constructor(
    private settingsService: SettingsService,
    private databaseService: DatabaseService,
    private authService: AuthService,
    private shopService: ShopService
  ) {}

  setActiveSection(section: 'shop-management' | 'shop-info' | 'backup' | 'users') {
    this.activeSection = section;
  }

  async ngOnInit() {
    await this.loadSettings();
    await this.loadShops();
    await this.loadUsers();
  }

  async loadSettings() {
    this.loading = true;
    try {
      this.shopName = await this.settingsService.getShopName();
      this.shopAddress = await this.settingsService.getShopAddress();
      this.shopPhone = await this.settingsService.getShopPhone();
      this.currency = await this.settingsService.getCurrency();
      this.taxEnabled = await this.settingsService.isTaxEnabled();
      this.taxRate = await this.settingsService.getTaxRate();
      this.adminEmail = await this.settingsService.getAdminEmail();
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      this.loading = false;
    }
  }

  async saveSettings() {
    this.saving = true;
    try {
      await this.settingsService.setSetting('shop_name', this.shopName);
      await this.settingsService.setSetting('shop_address', this.shopAddress.trim());
      await this.settingsService.setSetting('shop_phone', this.shopPhone.trim());
      await this.settingsService.setSetting('currency', this.currency);
      await this.settingsService.setSetting('tax_enabled', this.taxEnabled ? '1' : '0');
      await this.settingsService.setSetting('tax_rate', this.taxRate.toString());
      await this.settingsService.setSetting('admin_email', this.adminEmail.trim());
      alert('Settings saved successfully!');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Failed to save settings');
    } finally {
      this.saving = false;
    }
  }

  async loadUsers() {
    this.loadingUsers = true;
    try {
      const shopId = this.shopService.getActiveShopId();
      if (!shopId) {
        this.users = [];
      } else {
        this.users = await this.authService.getUsers(shopId);
      }
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      this.loadingUsers = false;
    }
  }

  async loadShops() {
    try {
      await this.shopService.loadUserShops();
      this.shops = this.shopService.getShopsSnapshot();
    } catch (error) {
      console.error('Error loading shops:', error);
    }
  }

  async createShop() {
    this.shopError = '';
    if (!this.newShopName.trim()) {
      this.shopError = 'Shop name is required.';
      return;
    }
    this.creatingShop = true;
    try {
      const result = await this.shopService.createShop(
        this.newShopName.trim(),
        this.newShopAddress.trim(),
        this.newShopPhone.trim()
      );
      if (!result.success) {
        this.shopError = result.error || 'Failed to create shop.';
        return;
      }
      this.newShopName = '';
      this.newShopAddress = '';
      this.newShopPhone = '';
      await this.loadSettings();
      await this.loadUsers();
    } catch (error) {
      console.error('Error creating shop:', error);
      this.shopError = 'Failed to create shop.';
    } finally {
      this.creatingShop = false;
    }
  }

  async createUser() {
    this.userError = '';
    this.userSuccess = '';
    const username = this.newUserUsername.trim();
    const password = this.newUserPassword;
    if (!username || !password) {
      this.userError = 'Username and password are required.';
      return;
    }
    const shopId = this.shopService.getActiveShopId();
    if (!shopId) {
      this.userError = 'Select a shop first.';
      return;
    }
    this.creatingUser = true;
    try {
      const result = await this.authService.createUser(username, password, shopId);
      if (!result.success) {
        this.userError = result.error || 'Failed to create user.';
        return;
      }
      this.userSuccess = 'User created successfully.';
      this.newUserUsername = '';
      this.newUserPassword = '';
      await this.loadUsers();
    } catch (error) {
      console.error('Error creating user:', error);
      this.userError = 'Failed to create user.';
    } finally {
      this.creatingUser = false;
    }
  }

  startEditUser(user: any) {
    this.userError = '';
    this.userSuccess = '';
    this.editingUserId = user.id;
    this.editUsername = user.username;
    this.editPassword = '';
  }

  cancelEditUser() {
    this.editingUserId = null;
    this.editUsername = '';
    this.editPassword = '';
  }

  async saveUserEdit() {
    if (this.editingUserId === null) return;
    this.userError = '';
    this.userSuccess = '';
    const username = this.editUsername.trim();
    if (!username) {
      this.userError = 'Username is required.';
      return;
    }
    const shopId = this.shopService.getActiveShopId();
    if (!shopId) {
      this.userError = 'Select a shop first.';
      return;
    }
    this.creatingUser = true;
    try {
      const result = await this.authService.updateUser(
        this.editingUserId,
        username,
        this.editPassword,
        shopId
      );
      if (!result.success) {
        this.userError = result.error || 'Failed to update user.';
        return;
      }
      this.userSuccess = 'User updated successfully.';
      this.cancelEditUser();
      await this.loadUsers();
    } catch (error) {
      console.error('Error updating user:', error);
      this.userError = 'Failed to update user.';
    } finally {
      this.creatingUser = false;
    }
  }

  async deleteUser(user: any) {
    if (user.role === 'admin') {
      this.userError = 'Admin user cannot be deleted.';
      return;
    }
    const shopId = this.shopService.getActiveShopId();
    if (!shopId) {
      this.userError = 'Select a shop first.';
      return;
    }
    if (!confirm(`Delete user "${user.username}"?`)) {
      return;
    }
    this.userError = '';
    this.userSuccess = '';
    try {
      const result = await this.authService.deleteUser(user.id, shopId);
      if (!result.success) {
        this.userError = result.error || 'Failed to delete user.';
        return;
      }
      this.userSuccess = 'User deleted.';
      await this.loadUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      this.userError = 'Failed to delete user.';
    }
  }

  async backupDatabase() {
    try {
      const result = await this.databaseService.backupDatabase();
      if (result.success) {
        alert(`Database backed up successfully!\nLocation: ${result.path}`);
      } else {
        alert('Failed to backup database');
      }
    } catch (error) {
      console.error('Error backing up database:', error);
      alert('Failed to backup database');
    }
  }

  async backupCsvData() {
    try {
      const result = await this.databaseService.backupCsv();
      if (result.success) {
        alert(`CSV backup created successfully!\nLocation: ${result.path}`);
      } else {
        alert(`Failed to create CSV backup${result.error ? `: ${result.error}` : ''}`);
      }
    } catch (error) {
      console.error('Error creating CSV backup:', error);
      alert('Failed to create CSV backup');
    }
  }

  async resetData() {
    if (!confirm('Are you sure you want to reset all data? This action cannot be undone!')) {
      return;
    }
    if (!confirm('This will delete ALL data. Type "RESET" to confirm.')) {
      return;
    }

    try {
      // This would need to be implemented in the database service
      alert('Data reset functionality needs to be implemented');
    } catch (error) {
      console.error('Error resetting data:', error);
      alert('Failed to reset data');
    }
  }
}
