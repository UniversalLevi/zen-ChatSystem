import mongoose from 'mongoose';
import { config } from '../src/config';
import { Message } from '../src/models';

/**
 * Recover all deleted messages by setting deletedAt to null
 * This will restore messages that were soft-deleted
 */
async function recoverDeletedMessages() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('Connected!');

    // Find all messages with deletedAt set
    const deletedMessages = await Message.find({ 
      deletedAt: { $ne: null } 
    }).select('_id content chatRoomId createdAt deletedAt');

    console.log(`\nFound ${deletedMessages.length} deleted messages`);

    if (deletedMessages.length === 0) {
      console.log('No deleted messages to recover.');
      await mongoose.disconnect();
      return;
    }

    // Show summary by room
    const roomCounts: Record<string, number> = {};
    deletedMessages.forEach(msg => {
      const roomId = msg.chatRoomId.toString();
      roomCounts[roomId] = (roomCounts[roomId] || 0) + 1;
    });

    console.log('\nDeleted messages by room:');
    for (const [roomId, count] of Object.entries(roomCounts)) {
      console.log(`  Room ${roomId}: ${count} messages`);
    }

    // Ask for confirmation
    console.log('\n⚠️  This will recover ALL deleted messages.');
    console.log('Press Ctrl+C to cancel, or wait 5 seconds to continue...');
    
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Recover all messages
    const result = await Message.updateMany(
      { deletedAt: { $ne: null } },
      { 
        $set: { 
          deletedAt: null,
          'visibility.userVisible': true,
          'visibility.adminVisible': true
        },
        $unset: { deletedBy: '' }
      }
    );

    console.log(`\n✅ Successfully recovered ${result.modifiedCount} messages!`);
    console.log('All messages have been restored and are now visible.');

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

recoverDeletedMessages();

