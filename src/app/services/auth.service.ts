import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { SupabaseService } from './supabase.service';
import { ShopService } from './shop.service';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUser: any = null;
  private isAuthenticated = false;
  private readonly backendUrl = environment.backendUrl;

  constructor(
    private supabaseService: SupabaseService,
    private shopService: ShopService,
    private router: Router
  ) {
    this.restoreSession();
  }

  private async restoreSession() {
    const client = this.supabaseService.getClient();
    const { data } = await client.auth.getSession();
    if (data.session?.user) {
      this.currentUser = data.session.user;
      this.isAuthenticated = true;
      await this.shopService.loadUserShops();
    }
  }

  async login(email: string, password: string): Promise<boolean> {
    try {
      const client = this.supabaseService.getClient();
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        return false;
      }
      this.currentUser = data.user;
      this.isAuthenticated = true;
      await this.shopService.loadUserShops();
      return true;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  }

  async loginWithPin(_pin: string): Promise<boolean> {
    return false;
  }

  async logout(): Promise<void> {
    const client = this.supabaseService.getClient();
    await client.auth.signOut();
    this.currentUser = null;
    this.isAuthenticated = false;
    localStorage.removeItem('activeShopId');
    this.router.navigate(['/login']);
  }

  isLoggedIn(): boolean {
    return this.isAuthenticated;
  }

  getCurrentUser(): any {
    return this.currentUser;
  }

  isAdmin(): boolean {
    return this.shopService.getActiveShopRole() === 'admin';
  }

  async getAccessToken(): Promise<string | null> {
    const client = this.supabaseService.getClient();
    const { data } = await client.auth.getSession();
    return data.session?.access_token || null;
  }

  async getUsers(shopId: string): Promise<any[]> {
    try {
      const token = await this.getAccessToken();
      if (!token) return [];
      const response = await fetch(`${this.backendUrl}/admin/list-users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ shopId })
      });
      const result = await response.json();
      if (!result.success) {
        console.error('Get users error:', result.error);
        return [];
      }
      return (result.data || []).map((row: any) => ({
        id: row.user_id,
        username: row.email || 'User',
        role: row.role
      }));
    } catch (error) {
      console.error('Get users error:', error);
      return [];
    }
  }

  async createUser(
    email: string,
    password: string,
    shopId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const token = await this.getAccessToken();
      if (!token) return { success: false, error: 'Not authenticated' };
      const response = await fetch(`${this.backendUrl}/admin/create-user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ email, password, shopId })
      });
      const result = await response.json();
      return result;
    } catch (error) {
      return { success: false, error: 'Failed to create user.' };
    }
  }

  async updateUser(
    userId: string,
    email: string,
    password: string | undefined,
    shopId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const token = await this.getAccessToken();
      if (!token) return { success: false, error: 'Not authenticated' };
      const response = await fetch(`${this.backendUrl}/admin/update-user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ userId, email, password, shopId })
      });
      return await response.json();
    } catch (error) {
      return { success: false, error: 'Failed to update user.' };
    }
  }

  async deleteUser(userId: string, shopId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const token = await this.getAccessToken();
      if (!token) return { success: false, error: 'Not authenticated' };
      const response = await fetch(`${this.backendUrl}/admin/delete-user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ userId, shopId })
      });
      return await response.json();
    } catch (error) {
      return { success: false, error: 'Failed to delete user.' };
    }
  }
}
