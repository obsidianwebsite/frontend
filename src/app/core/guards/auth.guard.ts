import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

function decodeJwtPayload(token: string): any | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getToken();

  if (token) {
    const payload = decodeJwtPayload(token);
    if (!payload?.exp || payload.exp * 1000 > Date.now()) {
      return true;
    }
  }

  router.navigate(['/login']);
  return false;
};

export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getToken();

  if (!token) {
    router.navigate(['/admin/login']);
    return false;
  }

  const payload = decodeJwtPayload(token);
  if (payload?.exp && payload.exp * 1000 <= Date.now()) {
    router.navigate(['/admin/login']);
    return false;
  }

  // Fail-closed: require explicit ADMIN role either in hydrated profile OR JWT payload
  const isProfileAdmin = authService.currentUser()?.role === 'ADMIN';
  const isTokenAdmin = payload?.role === 'ADMIN';
  if (!isProfileAdmin && !isTokenAdmin) {
    router.navigate(['/admin/login']);
    return false;
  }

  return true;
};

export const pinStageGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.preAuthData()?.token || sessionStorage.getItem('otb_preauth_token')) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};
