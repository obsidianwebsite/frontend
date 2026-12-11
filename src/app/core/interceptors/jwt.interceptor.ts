import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { catchError, throwError } from 'rxjs';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getToken();

  let modifiedReq = req;
  if (token && req.url.startsWith('/api/')) {
    modifiedReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  return next(modifiedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      // Auto-clear stale/expired session on 401 — exclude login/PIN/credential-validation endpoints
      const isAuthOrCredentialCheck =
        req.url.includes('/auth/login') ||
        req.url.includes('/auth/verify-pin') ||
        req.url.includes('/auth/admin-login') ||
        req.url.includes('/settings/change-password') ||
        req.url.includes('/settings/change-pin') ||
        req.url.includes('/transfers/verify-pin');

      const errorCode = error.error?.status;
      const isPinOrPasswordMismatch =
        errorCode === 'INVALID_PIN' ||
        errorCode === 'INVALID_OLD_PASSWORD' ||
        errorCode === 'INVALID_OLD_PIN';

      if (error.status === 401 && !isAuthOrCredentialCheck && !isPinOrPasswordMismatch) {
        if (authService.isAdmin()) {
          authService.adminLogout();
        } else {
          authService.logout();
        }
      }
      return throwError(() => error);
    })
  );
};
