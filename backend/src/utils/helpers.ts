import { Types } from 'mongoose';

export const toObjectId = (id: string): Types.ObjectId => {
  return new Types.ObjectId(id);
};

export const isValidObjectId = (id: string): boolean => {
  return Types.ObjectId.isValid(id);
};

export const generateRoomKey = (type: string, ...ids: string[]): string => {
  if (type === 'public') {
    return 'public:global';
  }
  if (type === 'admin_internal') {
    return 'admin:private';
  }
  if (type === 'mentorship') {
    return `mentor:${ids[0]}`;
  }
  // For DMs, sort IDs to ensure consistent room key
  const sortedIds = ids.sort();
  if (type === 'admin_dm') {
    return `dm:admin:${sortedIds[0]}`;
  }
  return `dm:${sortedIds[0]}:${sortedIds[1]}`;
};

export const sanitizeContent = (content: string): string => {
  return content.trim();
};

export const formatDate = (date: Date): string => {
  return date.toISOString();
};

