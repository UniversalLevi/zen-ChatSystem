import mongoose from 'mongoose';
import { config } from './index';
import { log } from '../utils/logger';

export const connectDatabase = async (): Promise<void> => {
  try {
    await mongoose.connect(config.mongodb.uri);
    log.database('connected', 'mongodb', {
      uri: config.mongodb.uri.replace(/\/\/.*@/, '//***:***@'), // Hide credentials
    });
  } catch (error) {
    log.error('MongoDB connection failed', error);
    process.exit(1);
  }
};

mongoose.connection.on('disconnected', () => {
  log.warn('MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  log.error('MongoDB connection error', err);
});

