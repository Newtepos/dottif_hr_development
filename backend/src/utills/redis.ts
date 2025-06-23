import { createClient } from 'redis';

// Create Redis client
const redis = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379'
});

// Handle Redis connection events
redis.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

redis.on('connect', () => {
  console.log('Connected to Redis');
});

// Connect to Redis
const connectRedis = async () => {
  try {
    if (!redis.isReady) {
      await redis.connect();
    }
  } catch (error) {
    console.error('Failed to connect to Redis:', error);
  }
};

// Initialize Redis connection
connectRedis();

// Cache helper functions
export const setCache = async (key: string, value: any, expireInSeconds: number = 3600) => {
  try {
    await redis.setEx(key, expireInSeconds, JSON.stringify(value));
  } catch (error) {
    console.error('Failed to set cache:', error);
  }
};

export const getCache = async (key: string) => {
  try {
    const cached = await redis.get(key);
    return cached ? JSON.parse(cached) : null;
  } catch (error) {
    console.error('Failed to get cache:', error);
    return null;
  }
};

export const deleteCache = async (key: string) => {
  try {
    await redis.del(key);
  } catch (error) {
    console.error('Failed to delete cache:', error);
  }
};

export const flushCache = async () => {
  try {
    await redis.flushAll();
  } catch (error) {
    console.error('Failed to flush cache:', error);
  }
};

export default redis; 