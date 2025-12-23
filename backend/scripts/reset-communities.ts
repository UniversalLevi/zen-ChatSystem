import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/zen-chat';

async function resetCommunities() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Import models
    const { Community } = await import('../src/models/Community.js');
    const { CommunityMember } = await import('../src/models/CommunityMember.js');
    const { Post } = await import('../src/models/Post.js');
    const { User } = await import('../src/models/User.js');

    // Get all communities
    const communities = await Community.find({});
    console.log(`Found ${communities.length} communities`);

    // Delete all communities and related data
    for (const community of communities) {
      console.log(`Deleting community: ${community.name} (${community.slug})`);
      
      // Delete community members
      await CommunityMember.deleteMany({ communityId: community._id });
      console.log(`  - Deleted members for ${community.name}`);
      
      // Delete posts
      await Post.deleteMany({ communityId: community._id });
      console.log(`  - Deleted posts for ${community.name}`);
      
      // Delete community
      await Community.findByIdAndDelete(community._id);
      console.log(`  - Deleted community ${community.name}`);
    }

    console.log('\nAll communities deleted. Creating new communities...\n');

    // Get a user ID to use as owner (we'll use the first user or create a test one)
    const owner = await User.findOne({});
    
    if (!owner) {
      console.log('No users found. Please create a user first.');
      process.exit(1);
    }

    console.log(`Using owner: ${owner.displayName} (${owner._id})`);

    // Create public community
    const publicCommunity = await Community.create({
      name: 'Public Community',
      description: 'A public community that anyone can join',
      visibility: 'public',
      ownerId: owner._id,
      slug: 'public-community',
      autoApprove: true,
      isPaid: false,
      currency: 'INR',
    });

    // Create owner membership for public community
    await CommunityMember.create({
      communityId: publicCommunity._id,
      userId: owner._id,
      role: 'owner',
      status: 'active',
      joinedAt: new Date(),
    });

    console.log(`✓ Created public community: ${publicCommunity.name} (${publicCommunity.slug})`);

    // Create private community
    const privateCommunity = await Community.create({
      name: 'Private Community',
      description: 'A private community that requires approval to join',
      visibility: 'private',
      ownerId: owner._id,
      slug: 'private-community',
      autoApprove: false,
      isPaid: false,
      currency: 'INR',
    });

    // Create owner membership for private community
    await CommunityMember.create({
      communityId: privateCommunity._id,
      userId: owner._id,
      role: 'owner',
      status: 'active',
      joinedAt: new Date(),
    });

    console.log(`✓ Created private community: ${privateCommunity.name} (${privateCommunity.slug})`);

    console.log('\n✓ Communities reset complete!');
    console.log('\nPublic Community:');
    console.log(`  - Name: ${publicCommunity.name}`);
    console.log(`  - Slug: ${publicCommunity.slug}`);
    console.log(`  - URL: http://localhost:3000/communities/${publicCommunity.slug}`);
    console.log('\nPrivate Community:');
    console.log(`  - Name: ${privateCommunity.name}`);
    console.log(`  - Slug: ${privateCommunity.slug}`);
    console.log(`  - URL: http://localhost:3000/communities/${privateCommunity.slug}`);

    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  } catch (error) {
    console.error('Error resetting communities:', error);
    process.exit(1);
  }
}

resetCommunities();

