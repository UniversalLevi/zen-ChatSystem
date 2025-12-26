import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../src/config';
import { User } from '../src/models';

async function seedSuperAdmin() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('Connected!');

    // Check if super admin already exists
    const existingSuperAdmin = await User.findOne({ email: 'superadmin@zenchat.com' });
    if (existingSuperAdmin) {
      console.log('Super admin user already exists!');
      console.log('Email: superadmin@zenchat.com');
      console.log('Password: superadmin@zen');
      console.log('Role:', existingSuperAdmin.role);
      await mongoose.disconnect();
      return;
    }

    // Hash password
    const passwordHash = await bcrypt.hash('superadmin@zen', 12);

    // Create super admin
    const superAdmin = await User.create({
      email: 'superadmin@zenchat.com',
      displayName: 'Super Admin',
      phone: '0000000000', // Default phone for super admin seed
      passwordHash,
      role: 'SUPER_ADMIN',
      status: 'active',
      permissions: {
        canUserChatUser: true,
        chatRestrictedToAdmin: false,
        mentorshipEnabled: true,
        monitorable: false,
      },
    });

    console.log('✅ Super admin user created successfully!');
    console.log('');
    console.log('Login credentials:');
    console.log('  Email: superadmin@zenchat.com');
    console.log('  Password: superadmin@zen');
    console.log('  Role: SUPER_ADMIN');
    console.log('');
    console.log('Go to: http://localhost:3000/auth/login');

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

seedSuperAdmin();

