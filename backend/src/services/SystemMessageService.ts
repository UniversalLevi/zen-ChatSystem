import { Types } from 'mongoose';
import { Message, IMessage } from '../models';
import { ChatType } from '../types';

type SystemEventFunction = (param: string) => string;
type SystemEventValue = string | SystemEventFunction;

const SYSTEM_EVENTS: Record<string, SystemEventValue> = {
  USER_MUTED: (displayName: string) => `${displayName} has been muted.`,
  USER_UNMUTED: (displayName: string) => `${displayName} has been unmuted.`,
  USER_BANNED: (displayName: string) => `${displayName} has been banned.`,
  SESSION_STARTED: 'Mentorship session has started.',
  SESSION_PAUSED: 'Mentorship session has been paused.',
  SESSION_ENDED: 'Mentorship session has ended.',
  ADMIN_JOINED: (displayName: string) => `${displayName} has joined the chat.`,
  ROOM_LOCKED: (reason: string) => `This conversation has been locked: ${reason}`,
  USER_JOINED: (displayName: string) => `${displayName} has joined.`,
  USER_LEFT: (displayName: string) => `${displayName} has left.`,
};

export type SystemEventType = keyof typeof SYSTEM_EVENTS;

export class SystemMessageService {
  static async createSystemMessage(
    roomId: string | Types.ObjectId,
    chatType: ChatType,
    eventType: SystemEventType,
    param?: string
  ): Promise<IMessage> {
    const eventValue = SYSTEM_EVENTS[eventType];
    const content = typeof eventValue === 'function'
      ? eventValue(param || '')
      : eventValue;

    const message = await Message.create({
      senderId: null,
      senderRole: 'ADMIN',
      chatRoomId: new Types.ObjectId(roomId.toString()),
      chatType,
      messageType: 'system',
      content,
      visibility: { userVisible: true, adminVisible: true },
    });

    return message;
  }

  static getEventTypes(): string[] {
    return Object.keys(SYSTEM_EVENTS);
  }
}

