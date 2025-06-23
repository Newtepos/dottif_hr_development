import { deleteCache, setCache, getCache } from './redis';

// Cache keys
export const CACHE_KEYS = {
  LEAVE_TYPES: 'leave_types_list'
};

// Cache expiration times (in seconds)
export const CACHE_EXPIRY = {
  LEAVE_TYPES: 86400, // 24 hours for leave types (rarely change)
  DEFAULT: 3600 // 1 hour default
};

/**
 * Clear leave type cache - use this when leave types are modified
 */
export const clearLeaveTypeCache = async () => {
  try {
    await deleteCache(CACHE_KEYS.LEAVE_TYPES);
    console.log('Leave type cache cleared successfully');
  } catch (error) {
    console.error('Failed to clear leave type cache:', error);
  }
};

/**
 * Set leave type data in cache
 */
export const setLeaveTypeCache = async (data: any) => {
  try {
    await setCache(CACHE_KEYS.LEAVE_TYPES, data, CACHE_EXPIRY.LEAVE_TYPES);
    console.log('Leave type cache set successfully');
  } catch (error) {
    console.error('Failed to set leave type cache:', error);
  }
};

/**
 * Get leave type data from cache
 */
export const getLeaveTypeCache = async () => {
  try {
    return await getCache(CACHE_KEYS.LEAVE_TYPES);
  } catch (error) {
    console.error('Failed to get leave type cache:', error);
    return null;
  }
}; 