import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { PinResetService } from '../../services/pin-reset.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  email = '';
  password = '';
  error = '';
  loading = false;
  logoError = false;
  showForgot = false;
  resetEmail = '';
  resetCode = '';
  newPassword = '';
  confirmPassword = '';
  resetError = '';
  resetInfo = '';
  resetLoading = false;

  constructor(
    private authService: AuthService,
    private pinResetService: PinResetService,
    private router: Router
  ) {
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/dashboard']);
    }
  }

  async login() {
    this.error = '';
    this.loading = true;

    try {
      const success = await this.authService.login(this.email, this.password);

      if (success) {
        this.router.navigate(['/dashboard']);
      } else {
        this.error = 'Invalid email or password';
      }
    } catch (error) {
      this.error = 'Login failed. Please try again.';
    } finally {
      this.loading = false;
    }
  }

  onLogoError() {
    this.logoError = true;
  }

  openForgotPassword() {
    this.showForgot = true;
    this.resetError = '';
    this.resetInfo = '';
    this.resetEmail = this.email || '';
    this.resetCode = '';
    this.newPassword = '';
    this.confirmPassword = '';
  }

  closeForgotPassword() {
    this.showForgot = false;
    this.resetError = '';
    this.resetInfo = '';
  }

  async sendResetCode() {
    this.resetError = '';
    this.resetInfo = '';
    this.resetLoading = true;
    try {
      if (!this.resetEmail || !this.resetEmail.includes('@')) {
        this.resetError = 'Enter a valid admin email.';
        return;
      }
      const result = await this.pinResetService.requestOtp(this.resetEmail.trim());
      if (!result.success) {
        this.resetError = result.error || 'Failed to send code.';
        return;
      }
      this.resetInfo = 'Verification code sent to admin email.';
    } catch (error) {
      this.resetError = 'Failed to send code.';
    } finally {
      this.resetLoading = false;
    }
  }

  async resetAdminPassword() {
    this.resetError = '';
    this.resetInfo = '';
    this.resetLoading = true;
    try {
      if (!this.resetCode.trim()) {
        this.resetError = 'Enter verification code.';
        return;
      }
      if (!this.newPassword || this.newPassword.length < 8) {
        this.resetError = 'New password must be at least 8 characters.';
        return;
      }
      if (this.newPassword !== this.confirmPassword) {
        this.resetError = 'Passwords do not match.';
        return;
      }

      const result = await this.pinResetService.resetAdminPassword(
        this.resetEmail.trim(),
        this.resetCode.trim(),
        this.newPassword
      );
      if (!result.success) {
        this.resetError = result.error || 'Failed to reset password.';
        return;
      }

      this.resetInfo = 'Password reset successful. You can sign in now.';
      this.password = '';
      this.email = this.resetEmail.trim();
      this.resetCode = '';
      this.newPassword = '';
      this.confirmPassword = '';
    } catch (error) {
      this.resetError = 'Failed to reset password.';
    } finally {
      this.resetLoading = false;
    }
  }
}
