import { Service, signal } from '@angular/core';

export type ToastType = 'danger' | 'warning' | 'success' | 'info';

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

const TOAST_DURATION_MS = 5000;

// Notifications globales affichées par le ToastContainer (erreurs API, confirmations etc.)
@Service()
export class ToastService {
  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();
  private nextId = 0;

  show(message: string, type: ToastType = 'info'): void {
    const id = this.nextId++;
    this._toasts.update((toasts) => [...toasts, { id, message, type }]);
    setTimeout(() => this.dismiss(id), TOAST_DURATION_MS);
  }

  error(message: string): void {
    this.show(message, 'danger');
  }

  dismiss(id: number): void {
    this._toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}
