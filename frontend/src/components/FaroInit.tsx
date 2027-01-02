'use client';

import { useEffect } from 'react';
import { getWebInstrumentations, initializeFaro } from '@grafana/faro-web-sdk';

let initialized = false;

export function FaroInit() {
  useEffect(() => {
    if (initialized) return;
    const url = process.env.NEXT_PUBLIC_FARO_COLLECTOR_URL?.trim();
    if (!url) return;

    initialized = true;
    initializeFaro({
      url,
      app: {
        name: process.env.NEXT_PUBLIC_FARO_APP_NAME?.trim() || 'maths-with-swapnil',
        version: '1.0.0',
        environment: process.env.NODE_ENV || 'production'
      },
      instrumentations: [...getWebInstrumentations()]
    });
  }, []);

  return null;
}
