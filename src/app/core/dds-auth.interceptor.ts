import { HttpInterceptorFn } from '@angular/common/http';

interface StoredSession {
  user_id?: number;
  username?: string;
  currentPlant?: string;
  token?: string;
}

export const ddsAuthInterceptor: HttpInterceptorFn = (request, next) => {
  const rawSession = localStorage.getItem('dds-helper-session');
  if (!rawSession) {
    return next(request);
  }

  try {
    const session = JSON.parse(rawSession) as StoredSession;
    const headers: Record<string, string> = {};

    if (session.token) {
      headers['Authorization'] = `Bearer ${session.token}`;
    }

    if (session.user_id) {
      headers['X-User-Id'] = String(session.user_id);
    }

    if (session.username) {
      headers['X-Username'] = session.username;
    }

    if (session.currentPlant) {
      headers['X-Plant'] = session.currentPlant;
    }

    return next(request.clone({ setHeaders: headers }));
  } catch {
    localStorage.removeItem('dds-helper-session');
    return next(request);
  }
};
