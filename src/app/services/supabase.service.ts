import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { LoadingService } from './loading.service';

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private client: SupabaseClient;

  constructor(private loadingService: LoadingService) {
    this.client = createClient(environment.supabaseUrl, environment.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
  }

  getClient() {
    return this.client;
  }

  async track<T>(promise: PromiseLike<T>): Promise<T> {
    this.loadingService.start();
    try {
      return await promise;
    } finally {
      this.loadingService.stop();
    }
  }
}
