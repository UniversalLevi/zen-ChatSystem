import dotenv from 'dotenv';
import path from 'path';
import { EmailService } from '../src/services/EmailService';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

async function testEmail() {
  console.log('Testing email configuration...');
  console.log('SMTP_HOST:', process.env.SMTP_HOST);
  console.log('SMTP_PORT:', process.env.SMTP_PORT);
  console.log('SMTP_USER:', process.env.SMTP_USER ? '***configured***' : 'NOT SET');
  console.log('SMTP_PASS:', process.env.SMTP_PASS ? '***configured***' : 'NOT SET');
  console.log('SMTP_FROM:', process.env.SMTP_FROM);
  console.log('FRONTEND_URL:', process.env.FRONTEND_URL);
  console.log('');

  const testEmail = 'deepanshu2059@gmail.com';
  
  try {
    console.log(`Sending test email to ${testEmail}...`);
    
    // Test with user DM notification
    await EmailService.sendUserDMNotification(
      testEmail,
      'Test Sender',
      'This is a test email from ZEN Chat System to verify email notifications are working correctly.'
    );
    
    console.log('✅ Email sent successfully!');
    console.log(`Check ${testEmail} inbox for the test email.`);
  } catch (error) {
    console.error('❌ Failed to send email:');
    console.error(error);
    
    if (error instanceof Error) {
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
    }
  }
}

testEmail()
  .then(() => {
    console.log('\nTest completed.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Unexpected error:', error);
    process.exit(1);
  });

