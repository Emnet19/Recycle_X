import { CorsOptions } from 'cors';
import { env } from '../config/env.config';

const allowedOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim());
const localDevOriginPattern = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (e.g. mobile apps, Postman), explicitly
    // whitelisted origins, and localhost during development for Flutter Web.
    if (
      !origin ||
      allowedOrigins.includes(origin) ||
      (env.NODE_ENV !== 'production' && localDevOriginPattern.test(origin))
    ) {
      callback(null, true);
    } else {
      callback(new Error(`Origin '${origin}' blocked by CORS policy.`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};
