import { Component, OnInit, OnDestroy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { LoadingService } from './services/loading.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CommonModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'Mobile Shop POS';
  error: string | null = null;
  loading = false;
  private loadingSub?: Subscription;

  constructor(private loadingService: LoadingService) {}

  ngOnInit() {
    // Check if Electron API is available
    if (typeof window !== 'undefined' && !window.electronAPI) {
      console.warn('Electron API not available - app may not work correctly');
    }
    this.loadingSub = this.loadingService.loading$.subscribe(isLoading => {
      this.loading = isLoading;
    });
  }

  ngOnDestroy() {
    this.loadingSub?.unsubscribe();
  }
}
