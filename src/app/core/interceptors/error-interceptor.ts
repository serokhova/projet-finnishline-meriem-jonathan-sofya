import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast-service';

// Gestion centralisée des erreurs http
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        toast.error(toUserMessage(error));
      }
      return throwError(() => error);
    })
  );
};

function toUserMessage(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'Unable to reach the server. Please check your internet connection.';
  }
  if (error.status === 401 || error.status === 403) {
    return 'Access to the transport data was refused (invalid API key).';
  }
  if (error.status === 404) {
    return 'The requested data could not be found.';
  }
  if (error.status === 429) {
    return 'Too many requests. Please wait a moment and try again.';
  }
  if (error.status >= 500) {
    return 'The transport service is temporarily unavailable. Please try again later.';
  }
  return 'An unexpected error occurred.';
}
