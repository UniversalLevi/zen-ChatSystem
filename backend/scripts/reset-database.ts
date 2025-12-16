import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../src/config';
import { User, Message, ChatRoom, DirectMessage, Conversation, Upload, AuditLog, MentorshipSession } from '../src/models';

async function resetDatabase() {
  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('✅ Connected to MongoDB!\n');

    console.log('🗑️  Clearing all collections...');
    
    // Delete all documents from all collections
    const collections = [
      { name: 'users', model: User },
      { name: 'messages', model: Message },
      { name: 'chatrooms', model: ChatRoom },
      { name: 'directmessages', model: DirectMessage },
      { name: 'conversations', model: Conversation },
      { name: 'uploads', model: Upload },
      { name: 'auditlogs', model: AuditLog },
      { name: 'mentorshipsessions', model: MentorshipSession },
    ];

    for (const collection of collections) {
      const count = await collection.model.countDocuments();
      if (count > 0) {
        await collection.model.deleteMany({});
        console.log(`   ✓ Cleared ${count} documents from ${collection.name}`);
      } else {
        console.log(`   - ${collection.name} was already empty`);
      }
    }

    console.log('\n👤 Creating admin user...');
    
    // Hash password
    const passwordHash = await bcrypt.hash('admin123', 12);

    // Create admin user
    const admin = await User.create({
      email: 'admin@example.com',
      displayName: 'Admin',
      phone: '0000000000',
      passwordHash,
      role: 'ADMIN',
      status: 'active',
      permissions: {
        canUserChatUser: true,
        chatRestrictedToAdmin: false,
        mentorshipEnabled: true,
        monitorable: false,
      },
    });

    console.log('✅ Admin user created successfully!');
    console.log('');
    console.log('📋 Login Credentials:');
    console.log('   Email: admin@example.com');
    console.log('   Password: admin123');
    console.log('   Phone: 0000000000');
    console.log('');
    console.log('🌐 Login URL: http://localhost:3000/auth/login');
    console.log('');
    console.log('✨ Database reset complete! You can now create new users.');

    await mongoose.disconnect();
    console.log('\n👋 Disconnected from MongoDB');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

resetDatabase();

