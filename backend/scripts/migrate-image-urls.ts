import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { User } from '../src/models/User';
import { Community } from '../src/models/Community';
import { Message } from '../src/models/Message';
import { Post } from '../src/models/Post';
import { Upload } from '../src/models/Upload';
import { CommunityPost } from '../src/models/CommunityPost';
import { DirectMessage } from '../src/models/DirectMessage';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/apsox';

// Old domain patterns to replace
const OLD_DOMAINS = [
  'zenguardhq.com',
  'zenguard.com',
  'www.zenguardhq.com',
  'www.zenguard.com',
];

// New domain (can be set via env or defaults to apsox.com)
const NEW_DOMAIN = process.env.NEW_IMAGE_DOMAIN || 'apsox.com';
const USE_HTTPS = process.env.USE_HTTPS !== 'false'; // Default to true
const PROTOCOL = USE_HTTPS ? 'https' : 'http';

/**
 * Replace old domain in a URL with new domain
 */
function replaceDomain(url: string): string {
  if (!url) return url;
  
  let updatedUrl = url;
  
  for (const oldDomain of OLD_DOMAINS) {
    // Replace http://olddomain or https://olddomain
    updatedUrl = updatedUrl.replace(
      new RegExp(`https?://${oldDomain.replace(/\./g, '\\.')}`, 'gi'),
      `${PROTOCOL}://${NEW_DOMAIN}`
    );
    // Also handle URLs without protocol (relative or protocol-relative)
    if (updatedUrl.startsWith('//')) {
      updatedUrl = updatedUrl.replace(
        new RegExp(`//${oldDomain.replace(/\./g, '\\.')}`, 'gi'),
        `//${NEW_DOMAIN}`
      );
    }
  }
  
  return updatedUrl;
}

async function migrateImageUrls() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    console.log(`Replacing domains: ${OLD_DOMAINS.join(', ')} → ${PROTOCOL}://${NEW_DOMAIN}\n`);

    let totalUpdated = 0;

    // 1. Update User profile pictures
    console.log('Updating User profile pictures...');
    const users = await User.find({ profilePicture: { $exists: true, $ne: null } });
    let userCount = 0;
    for (const user of users) {
      if (user.profilePicture) {
        const newUrl = replaceDomain(user.profilePicture);
        if (newUrl !== user.profilePicture) {
          await User.updateOne({ _id: user._id }, { $set: { profilePicture: newUrl } });
          userCount++;
          console.log(`  ✓ Updated user ${user._id}: ${user.profilePicture} → ${newUrl}`);
        }
      }
    }
    console.log(`  Updated ${userCount} user profile pictures\n`);
    totalUpdated += userCount;

    // 2. Update Community cover images
    console.log('Updating Community cover images...');
    const communities = await Community.find({ coverImage: { $exists: true, $ne: null } });
    let communityCount = 0;
    for (const community of communities) {
      if (community.coverImage) {
        const newUrl = replaceDomain(community.coverImage);
        if (newUrl !== community.coverImage) {
          await Community.updateOne({ _id: community._id }, { $set: { coverImage: newUrl } });
          communityCount++;
          console.log(`  ✓ Updated community ${community.slug}: ${community.coverImage} → ${newUrl}`);
        }
      }
    }
    console.log(`  Updated ${communityCount} community cover images\n`);
    totalUpdated += communityCount;

    // 3. Update Upload URLs
    console.log('Updating Upload URLs...');
    const uploads = await Upload.find({ url: { $exists: true } });
    let uploadCount = 0;
    for (const upload of uploads) {
      if (upload.url) {
        const newUrl = replaceDomain(upload.url);
        if (newUrl !== upload.url) {
          await Upload.updateOne({ _id: upload._id }, { $set: { url: newUrl } });
          uploadCount++;
          console.log(`  ✓ Updated upload ${upload._id}: ${upload.url} → ${newUrl}`);
        }
      }
    }
    console.log(`  Updated ${uploadCount} upload URLs\n`);
    totalUpdated += uploadCount;

    // 4. Update Message attachments
    console.log('Updating Message attachments...');
    const messages = await Message.find({ attachments: { $exists: true, $ne: [] } });
    let messageCount = 0;
    let attachmentCount = 0;
    for (const message of messages) {
      if (message.attachments && message.attachments.length > 0) {
        let updated = false;
        const updatedAttachments = message.attachments.map((att) => {
          const newUrl = replaceDomain(att.url);
          if (newUrl !== att.url) {
            updated = true;
            attachmentCount++;
            return { ...att, url: newUrl };
          }
          return att;
        });
        
        if (updated) {
          await Message.updateOne({ _id: message._id }, { $set: { attachments: updatedAttachments } });
          messageCount++;
        }
      }
    }
    console.log(`  Updated ${attachmentCount} attachments in ${messageCount} messages\n`);
    totalUpdated += attachmentCount;

    // 5. Update Post media
    console.log('Updating Post media...');
    const posts = await Post.find({ media: { $exists: true, $ne: [] } });
    let postCount = 0;
    let mediaCount = 0;
    for (const post of posts) {
      if (post.media && post.media.length > 0) {
        let updated = false;
        const updatedMedia = post.media.map((med) => {
          const newUrl = replaceDomain(med.url);
          if (newUrl !== med.url) {
            updated = true;
            mediaCount++;
            return { ...med, url: newUrl };
          }
          return med;
        });
        
        if (updated) {
          await Post.updateOne({ _id: post._id }, { $set: { media: updatedMedia } });
          postCount++;
        }
      }
    }
    console.log(`  Updated ${mediaCount} media items in ${postCount} posts\n`);
    totalUpdated += mediaCount;

    // 6. Update CommunityPost media
    console.log('Updating CommunityPost media...');
    try {
      const communityPosts = await CommunityPost.find({ media: { $exists: true, $ne: [] } });
      let commPostCount = 0;
      let commMediaCount = 0;
      for (const commPost of communityPosts) {
        if (commPost.media && commPost.media.length > 0) {
          let updated = false;
          const updatedMedia = commPost.media.map((med: any) => {
            const newUrl = replaceDomain(med.url);
            if (newUrl !== med.url) {
              updated = true;
              commMediaCount++;
              return { ...med, url: newUrl };
            }
            return med;
          });
          
          if (updated) {
            await CommunityPost.updateOne({ _id: commPost._id }, { $set: { media: updatedMedia } });
            commPostCount++;
          }
        }
      }
      console.log(`  Updated ${commMediaCount} media items in ${commPostCount} community posts\n`);
      totalUpdated += commMediaCount;
    } catch (error: any) {
      console.log(`  CommunityPost update skipped: ${error.message}\n`);
    }

    // 7. Update DirectMessage attachments
    console.log('Updating DirectMessage attachments...');
    try {
      const directMessages = await DirectMessage.find({ attachments: { $exists: true, $ne: [] } });
      let dmCount = 0;
      let dmAttachmentCount = 0;
      for (const dm of directMessages) {
        if (dm.attachments && dm.attachments.length > 0) {
          let updated = false;
          const updatedAttachments = dm.attachments.map((att: any) => {
            const newUrl = replaceDomain(att.url);
            if (newUrl !== att.url) {
              updated = true;
              dmAttachmentCount++;
              return { ...att, url: newUrl };
            }
            return att;
          });
          
          if (updated) {
            await DirectMessage.updateOne({ _id: dm._id }, { $set: { attachments: updatedAttachments } });
            dmCount++;
          }
        }
      }
      console.log(`  Updated ${dmAttachmentCount} attachments in ${dmCount} direct messages\n`);
      totalUpdated += dmAttachmentCount;
    } catch (error: any) {
      console.log(`  DirectMessage update skipped: ${error.message}\n`);
    }

    console.log(`\n✅ Migration complete!`);
    console.log(`   Total items updated: ${totalUpdated}`);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

// Run migration
migrateImageUrls()
  .then(() => {
    console.log('\nMigration completed successfully.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration error:', error);
    process.exit(1);
  });

