import type { Locale } from '@somba/contracts';

export interface RequestContext {
  requestId: string;
  locale: Locale;
}

// Augment Express Request to carry our context
declare module 'express' {
  interface Request {
    context: RequestContext;
    user?: import('@somba/contracts').PublicUser | null;
  }
}
