import mongoose from 'mongoose';
import { config } from '../src/config';
import { Message, DirectMessage } from '../src/models';

/**
 * Diagnostic script to check message status in database
 * Shows total messages, deleted messages, and messages by room
 */
async function diagnoseMessages() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('Connected!');

    // Check regular messages
    const totalMessages = await Message.countDocuments({});
    const deletedMessages = await Message.countDocuments({ deletedAt: { $ne: null } });
    const activeMessages = await Message.countDocuments({ deletedAt: null });

    console.log('\n=== Regular Messages (Chat Rooms) ===');
    console.log(`Total messages: ${totalMessages}`);
    console.log(`Active messages (not deleted): ${activeMessages}`);
    console.log(`Deleted messages (soft-deleted): ${deletedMessages}`);
    console.log(`Hard-deleted (unrecoverable): ${totalMessages - activeMessages - deletedMessages}`);

    // Check DirectMessages
    const totalDMs = await DirectMessage.countDocuments({});
    const deletedDMs = await DirectMessage.countDocuments({ deletedAt: { $ne: null } });
    const activeDMs = await DirectMessage.countDocuments({ deletedAt: null });

    console.log('\n=== Direct Messages ===');
    console.log(`Total DMs: ${totalDMs}`);
    console.log(`Active DMs (not deleted): ${activeDMs}`);
    console.log(`Deleted DMs (soft-deleted): ${deletedDMs}`);
    console.log(`Hard-deleted (unrecoverable): ${totalDMs - activeDMs - deletedDMs}`);

    // Group messages by room
    console.log('\n=== Messages by Room ===');
    const messagesByRoom = await Message.aggregate([
      {
        $group: {
          _id: '$chatRoomId',
          total: { $sum: 1 },
          deleted: {
            $sum: { $cond: [{ $ne: ['$deletedAt', null] }, 1, 0] }
          },
          active: {
            $sum: { $cond: [{ $eq: ['$deletedAt', null] }, 1, 0] }
          }
        }
      },
      { $sort: { total: -1 } },
      { $limit: 20 }
    ]);

    for (const room of messagesByRoom) {
      console.log(`Room ${room._id}: ${room.total} total (${room.active} active, ${room.deleted} deleted)`);
    }

    // Check for messages with visibility issues
    const hiddenMessages = await Message.countDocuments({
      deletedAt: null,
      'visibility.userVisible': false,
      'visibility.adminVisible': false
    });

    if (hiddenMessages > 0) {
      console.log(`\n⚠️  Found ${hiddenMessages} messages that are hidden (both userVisible and adminVisible are false)`);
    }

    // Check recent messages
    console.log('\n=== Recent Messages (last 10) ===');
    const recentMessages = await Message.find({})
      .sort({ createdAt: -1 })
      .limit(10)
      .select('_id content chatRoomId createdAt deletedAt visibility')
      .lean();

    for (const msg of recentMessages) {
      const status = msg.deletedAt ? 'DELETED' : 'ACTIVE';
      const visible = msg.visibility?.userVisible && msg.visibility?.adminVisible ? 'VISIBLE' : 'HIDDEN';
      console.log(`[${status}/${visible}] ${msg._id} - Room: ${msg.chatRoomId} - ${msg.content?.substring(0, 50) || '(no content)'}`);
    }

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

diagnoseMessages();

