import { Injectable, NestMiddleware } from '@nestjs/common';
import { nanoid } from 'nanoid';
import type { Request, Response, NextFunction } from 'express';
import type { Locale } from '@somba/contracts';

/**
 * Injects req.context = { requestId, locale } for every incoming request.
 * requestId: 'req_' + nanoid(21) — unique per request, surfaced in error envelopes.
 * locale: derived from the Accept-Language header, first matching 'fr' or 'en'; defaults to 'fr'.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    const acceptLang = (req.headers['accept-language'] ?? '') as string;
    const locale = parseLocale(acceptLang);

    req.context = {
      requestId: `req_${nanoid(21)}`,
      locale,
    };

    next();
  }
}

function parseLocale(header: string): Locale {
  // Accept-Language header: "fr-CD,fr;q=0.9,en;q=0.8"
  const parts = header
    .split(',')
    .map((p) => p.trim().split(';')[0].trim().toLowerCase().slice(0, 2));

  for (const lang of parts) {
    if (lang === 'fr') return 'fr';
    if (lang === 'en') return 'en';
  }
  return 'fr'; // default
}
