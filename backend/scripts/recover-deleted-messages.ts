import mongoose from 'mongoose';
import { config } from '../src/config';
import { Message, DirectMessage } from '../src/models';

/**
 * Recover all deleted messages by setting deletedAt to null
 * This will restore messages that were soft-deleted
 * NOTE: Messages hard-deleted (when rooms are deleted) cannot be recovered
 */
async function recoverDeletedMessages() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('Connected!');

    // Find all regular messages with deletedAt set
    const deletedMessages = await Message.find({ 
      deletedAt: { $ne: null } 
    }).select('_id content chatRoomId createdAt deletedAt');

    // Find all DirectMessages with deletedAt set
    const deletedDMs = await DirectMessage.find({ 
      deletedAt: { $ne: null } 
    }).select('_id content conversationId createdAt deletedAt');

    console.log(`\nFound ${deletedMessages.length} deleted regular messages`);
    console.log(`Found ${deletedDMs.length} deleted direct messages`);

    if (deletedMessages.length === 0 && deletedDMs.length === 0) {
      console.log('\nNo deleted messages to recover.');
      console.log('\n⚠️  Note: If messages were deleted when a room was deleted,');
      console.log('   they were hard-deleted and cannot be recovered.');
      console.log('   Run "npm run diagnose-messages" to see message statistics.');
      await mongoose.disconnect();
      return;
    }

    // Show summary by room for regular messages
    if (deletedMessages.length > 0) {
      const roomCounts: Record<string, number> = {};
      deletedMessages.forEach(msg => {
        const roomId = msg.chatRoomId.toString();
        roomCounts[roomId] = (roomCounts[roomId] || 0) + 1;
      });

      console.log('\nDeleted regular messages by room:');
      for (const [roomId, count] of Object.entries(roomCounts)) {
        console.log(`  Room ${roomId}: ${count} messages`);
      }
    }

    // Show summary by conversation for DMs
    if (deletedDMs.length > 0) {
      const convCounts: Record<string, number> = {};
      deletedDMs.forEach(msg => {
        const convId = msg.conversationId.toString();
        convCounts[convId] = (convCounts[convId] || 0) + 1;
      });

      console.log('\nDeleted direct messages by conversation:');
      for (const [convId, count] of Object.entries(convCounts)) {
        console.log(`  Conversation ${convId}: ${count} messages`);
      }
    }

    // Ask for confirmation
    console.log('\n⚠️  This will recover ALL soft-deleted messages.');
    console.log('   (Messages hard-deleted when rooms were deleted cannot be recovered)');
    console.log('Press Ctrl+C to cancel, or wait 5 seconds to continue...');
    
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Recover regular messages
    let regularRecovered = 0;
    if (deletedMessages.length > 0) {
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
      regularRecovered = result.modifiedCount;
    }

    // Recover DirectMessages
    let dmRecovered = 0;
    if (deletedDMs.length > 0) {
      const result = await DirectMessage.updateMany(
        { deletedAt: { $ne: null } },
        { 
          $set: { deletedAt: null },
          $unset: { deletedBy: '' }
        }
      );
      dmRecovered = result.modifiedCount;
    }

    console.log(`\n✅ Successfully recovered:`);
    console.log(`   - ${regularRecovered} regular messages`);
    console.log(`   - ${dmRecovered} direct messages`);
    console.log('All messages have been restored and are now visible.');

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

recoverDeletedMessages();

