import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../src/config';

async function seedAdmin() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('Connected!');

    const User = mongoose.model('User', new mongoose.Schema({
      email: String,
      displayName: String,
      phone: String,
      passwordHash: String,
      role: String,
      status: String,
      permissions: {
        canUserChatUser: Boolean,
        chatRestrictedToAdmin: Boolean,
        mentorshipEnabled: Boolean,
        monitorable: Boolean,
      },
      createdAt: Date,
      updatedAt: Date,
    }));

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: 'admin@example.com' });
    if (existingAdmin) {
      console.log('Admin user already exists!');
      console.log('Email: admin@example.com');
      console.log('Password: admin123');
      await mongoose.disconnect();
      return;
    }

    // Hash password
    const passwordHash = await bcrypt.hash('admin123', 12);

    // Create admin
    await User.create({
      email: 'admin@example.com',
      displayName: 'Admin',
      phone: '0000000000', // Default phone for admin seed
      passwordHash,
      role: 'ADMIN',
      status: 'active',
      permissions: {
        canUserChatUser: true,
        chatRestrictedToAdmin: false,
        mentorshipEnabled: true,
        monitorable: false,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    console.log('✅ Admin user created successfully!');
    console.log('');
    console.log('Login credentials:');
    console.log('  Email: admin@example.com');
    console.log('  Password: admin123');
    console.log('');
    console.log('Go to: http://localhost:3000/auth/login');

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

seedAdmin();

