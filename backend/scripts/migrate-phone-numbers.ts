import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { User } from '../src/models';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

async function migratePhoneNumbers() {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/zen-chat';
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    // Find all users without phone numbers
    const usersWithoutPhone = await User.find({
      $or: [
        { phone: { $exists: false } },
        { phone: null },
        { phone: '' },
      ],
    });

    console.log(`Found ${usersWithoutPhone.length} users without phone numbers`);

    if (usersWithoutPhone.length === 0) {
      console.log('No users need migration. Exiting.');
      await mongoose.disconnect();
      return;
    }

    // Update users with default phone numbers
    let updated = 0;
    for (const user of usersWithoutPhone) {
      // Generate a default phone number based on user ID
      // Format: 0000000000 + last 4 digits of user ID
      const userIdStr = user._id.toString();
      const last4Digits = userIdStr.slice(-4).padStart(4, '0');
      const defaultPhone = `000000${last4Digits}`;

      user.phone = defaultPhone;
      await user.save();
      updated++;
      console.log(`Updated user ${user.email} with phone: ${defaultPhone}`);
    }

    console.log(`\n✅ Migration complete! Updated ${updated} users with default phone numbers.`);
    console.log('\n⚠️  IMPORTANT: Users should update their phone numbers in their profile settings.');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

migratePhoneNumbers()
  .then(() => {
    console.log('\nMigration script completed successfully.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration script failed:', error);
    process.exit(1);
  });

