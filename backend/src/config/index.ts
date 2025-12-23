import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/zen-chat',
  },
  
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'default-access-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'default-refresh-secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  
  cors: {
    origin: (() => {
      const origins = (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map(o => o.trim());
      
      // In development, allow Cloudflare Tunnel origins dynamically
      if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
        return (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
          // Allow if in the configured list
          if (origin && origins.includes(origin)) {
            callback(null, true);
            return;
          }
          
          // Allow Cloudflare Tunnel origins in development
          if (origin && origin.includes('trycloudflare.com')) {
            callback(null, true);
            return;
          }
          
          // Allow localhost in development
          if (origin && (origin.includes('localhost') || origin.includes('127.0.0.1'))) {
            callback(null, true);
            return;
          }
          
          // Deny by default
          callback(null, false);
        };
      }
      
      // Production: strict origin check (array format)
      return origins;
    })(),
  },
  
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    messageMax: parseInt(process.env.MESSAGE_RATE_LIMIT_MAX || '30', 10),
  },
  
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
};

export const messageRules = {
  maxLength: 2000,
  minLength: 1,
  spamCooldown: 1000, // 1 sec between identical messages
};

export const autoMuteRules = {
  identicalMessages: 3,
  messagesPerMinute: 50,
  muteDuration: 300000, // 5 minutes
};

