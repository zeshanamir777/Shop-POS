import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PinResetService {
  private apiBase = localStorage.getItem('pinResetApiBase') || environment.backendUrl;

  private async post<T>(path: string, body: Record<string, unknown>): Promise<T> {
    const response = await fetch(`${this.apiBase}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    return response.json() as Promise<T>;
  }

  async requestOtp(email: string): Promise<{ success: boolean; error?: string }> {
    return this.post('/otp/request', { email });
  }

  async verifyOtp(email: string, code: string): Promise<{ success: boolean; error?: string }> {
    return this.post('/otp/verify', { email, code });
  }

  async resetAdminPassword(
    email: string,
    code: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    return this.post('/admin/reset-password', { email, code, newPassword });
  }
}
