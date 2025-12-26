import mongoose from 'mongoose';
import { config } from '../src/config';
import { Message, ChatRoom } from '../src/models';

/**
 * Comprehensive script to recover group messages
 * Checks for soft-deleted messages and attempts recovery
 */
async function recoverGroupMessages() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('Connected!');

    // First, check all group rooms
    const groupRooms = await ChatRoom.find({ type: 'group' })
      .select('_id name type createdAt')
      .lean();

    console.log(`\n=== Found ${groupRooms.length} group rooms ===`);
    
    if (groupRooms.length === 0) {
      console.log('No group rooms found in database.');
      console.log('⚠️  If group rooms were deleted, their messages were hard-deleted and cannot be recovered.');
      await mongoose.disconnect();
      return;
    }

    // Check messages for each group room
    let totalRecoverable = 0;
    const roomStats: Array<{
      roomId: string;
      roomName: string;
      total: number;
      active: number;
      deleted: number;
      recoverable: number;
    }> = [];

    for (const room of groupRooms) {
      const total = await Message.countDocuments({ chatRoomId: room._id });
      const active = await Message.countDocuments({ 
        chatRoomId: room._id,
        deletedAt: null 
      });
      const deleted = await Message.countDocuments({ 
        chatRoomId: room._id,
        deletedAt: { $ne: null } 
      });

      roomStats.push({
        roomId: room._id.toString(),
        roomName: room.name || 'Unnamed Group',
        total,
        active,
        deleted,
        recoverable: deleted
      });

      totalRecoverable += deleted;
    }

    // Display statistics
    console.log('\n=== Group Messages Statistics ===');
    for (const stat of roomStats) {
      console.log(`\nRoom: ${stat.roomName} (${stat.roomId})`);
      console.log(`  Total messages: ${stat.total}`);
      console.log(`  Active messages: ${stat.active}`);
      console.log(`  Deleted messages (recoverable): ${stat.deleted}`);
    }

    // Check for messages that might be hidden due to visibility
    const hiddenMessages = await Message.countDocuments({
      chatType: 'group',
      deletedAt: null,
      $or: [
        { 'visibility.userVisible': false },
        { 'visibility.adminVisible': false }
      ]
    });

    if (hiddenMessages > 0) {
      console.log(`\n⚠️  Found ${hiddenMessages} group messages that are hidden (visibility issues)`);
    }

    // Check for messages in deleted rooms (hard-deleted, unrecoverable)
    const allGroupMessages = await Message.distinct('chatRoomId', { chatType: 'group' });
    const existingRoomIds = groupRooms.map(r => r._id.toString());
    const deletedRoomIds = allGroupMessages
      .map(id => id.toString())
      .filter(id => !existingRoomIds.includes(id));

    if (deletedRoomIds.length > 0) {
      console.log(`\n⚠️  Found messages from ${deletedRoomIds.length} deleted group rooms`);
      console.log('   These messages were hard-deleted and CANNOT be recovered from the database.');
      console.log('   You would need to restore from a MongoDB backup.');
    }

    // If there are recoverable messages, offer to recover them
    if (totalRecoverable > 0) {
      console.log(`\n=== Recovery Available ===`);
      console.log(`Found ${totalRecoverable} soft-deleted group messages that can be recovered.`);
      console.log('\n⚠️  This will recover ALL soft-deleted group messages.');
      console.log('Press Ctrl+C to cancel, or wait 5 seconds to continue...');
      
      await new Promise(resolve => setTimeout(resolve, 5000));

      // Recover all soft-deleted group messages
      const result = await Message.updateMany(
        { 
          chatType: 'group',
          deletedAt: { $ne: null } 
        },
        { 
          $set: { 
            deletedAt: null,
            'visibility.userVisible': true,
            'visibility.adminVisible': true
          },
          $unset: { deletedBy: '' }
        }
      );

      console.log(`\n✅ Successfully recovered ${result.modifiedCount} group messages!`);
      console.log('All recovered messages are now visible.');
    } else {
      console.log('\n=== No Recoverable Messages ===');
      console.log('No soft-deleted group messages found.');
      
      if (deletedRoomIds.length > 0) {
        console.log('\n⚠️  IMPORTANT: Some group messages were hard-deleted when rooms were deleted.');
        console.log('   To recover these, you would need to:');
        console.log('   1. Restore from a MongoDB backup');
        console.log('   2. Or check if MongoDB oplog has the data (if enabled)');
      }
    }

    // Show recent group messages to verify
    console.log('\n=== Recent Group Messages (last 10) ===');
    const recentMessages = await Message.find({ chatType: 'group' })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('chatRoomId', 'name type')
      .populate('senderId', 'displayName username')
      .select('content chatRoomId senderId createdAt deletedAt')
      .lean();

    for (const msg of recentMessages) {
      const room = msg.chatRoomId as any;
      const sender = msg.senderId as any;
      const status = msg.deletedAt ? 'DELETED' : 'ACTIVE';
      const roomName = room?.name || 'Unknown Room';
      const senderName = sender?.displayName || sender?.username || 'Unknown';
      console.log(`[${status}] ${roomName} - ${senderName}: ${(msg.content || '').substring(0, 50)}`);
    }

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

recoverGroupMessages();

