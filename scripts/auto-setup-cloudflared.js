#!/usr/bin/env node

/**
 * Automated Cloudflare Tunnel setup
 * Reads URLs from tunnel windows (you'll need to copy them manually for now)
 * Or prompts you to enter them
 * 
 * Usage: node scripts/auto-setup-cloudflared.js
 * OR: node scripts/auto-setup-cloudflared.js <frontend-url> <backend-url>
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const args = process.argv.slice(2);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

function updateEnvFiles(frontendUrl, backendUrl) {
  console.log('\nUpdating environment files...\n');
  
  // Update frontend .env.local
  const frontendEnvPath = path.join(__dirname, '..', 'frontend', '.env.local');
  let frontendEnv = '';
  
  if (fs.existsSync(frontendEnvPath)) {
    frontendEnv = fs.readFileSync(frontendEnvPath, 'utf8');
  }
  
  // Update or add NEXT_PUBLIC_API_URL
  if (frontendEnv.includes('NEXT_PUBLIC_API_URL=')) {
    frontendEnv = frontendEnv.replace(/NEXT_PUBLIC_API_URL=.*/g, `NEXT_PUBLIC_API_URL=${backendUrl}`);
  } else {
    frontendEnv += (frontendEnv ? '\n' : '') + `NEXT_PUBLIC_API_URL=${backendUrl}`;
  }
  
  // Update or add NEXT_PUBLIC_SOCKET_URL
  if (frontendEnv.includes('NEXT_PUBLIC_SOCKET_URL=')) {
    frontendEnv = frontendEnv.replace(/NEXT_PUBLIC_SOCKET_URL=.*/g, `NEXT_PUBLIC_SOCKET_URL=${backendUrl}`);
  } else {
    frontendEnv += `\nNEXT_PUBLIC_SOCKET_URL=${backendUrl}`;
  }
  
  frontendEnv = frontendEnv.trim() + '\n';
  fs.writeFileSync(frontendEnvPath, frontendEnv);
  console.log('✓ Updated frontend/.env.local');
  
  // Update backend .env
  const backendEnvPath = path.join(__dirname, '..', 'backend', '.env');
  let backendEnv = '';
  
  if (fs.existsSync(backendEnvPath)) {
    backendEnv = fs.readFileSync(backendEnvPath, 'utf8');
  }
  
  // Update or add CORS_ORIGIN
  const corsOrigin = `http://localhost:3000,${frontendUrl}`;
  if (backendEnv.includes('CORS_ORIGIN=')) {
    backendEnv = backendEnv.replace(/CORS_ORIGIN=.*/g, `CORS_ORIGIN=${corsOrigin}`);
  } else {
    backendEnv += (backendEnv ? '\n' : '') + `CORS_ORIGIN=${corsOrigin}`;
  }
  
  backendEnv = backendEnv.trim() + '\n';
  fs.writeFileSync(backendEnvPath, backendEnv);
  console.log('✓ Updated backend/.env');
}

async function main() {
  console.log('🚀 Cloudflare Tunnel Setup\n');
  
  let frontendUrl, backendUrl;
  
  if (args.length >= 2) {
    // URLs provided as arguments
    frontendUrl = args[0].replace(/\/$/, '');
    backendUrl = args[1].replace(/\/$/, '');
  } else {
    // Prompt for URLs
    console.log('Copy the URLs from your Cloudflare Tunnel windows.');
    console.log('They look like: https://xxxx-xx-xx-xx-xx.trycloudflare.com\n');
    
    frontendUrl = await question('Enter Frontend URL (port 3000): ');
    backendUrl = await question('Enter Backend URL (port 5000): ');
    
    frontendUrl = frontendUrl.trim().replace(/\/$/, '');
    backendUrl = backendUrl.trim().replace(/\/$/, '');
    
    if (!frontendUrl || !backendUrl) {
      console.error('\nError: Both URLs are required');
      rl.close();
      process.exit(1);
    }
  }
  
  console.log(`\nFrontend URL: ${frontendUrl}`);
  console.log(`Backend URL: ${backendUrl}\n`);
  
  updateEnvFiles(frontendUrl, backendUrl);
  
  console.log('\n✅ Setup complete!\n');
  console.log('⚠️  IMPORTANT: Next.js requires a server restart to pick up env variables!');
  console.log('\nNext steps:');
  console.log('  1. Stop your frontend server (Ctrl+C)');
  console.log('  2. Restart your frontend server: cd frontend && npm run dev');
  console.log('  3. Restart your backend server (Ctrl+C and restart)');
  console.log(`  4. Share this URL with your friend: ${frontendUrl}`);
  console.log('\n💡 The system now automatically detects Cloudflare Tunnel!');
  console.log('   The frontend will automatically use the correct backend URL.');
  console.log('\n💡 To switch back to localhost, run:');
  console.log('   node scripts/switch-to-localhost.js');
  console.log('   (And restart both servers again)\n');
  
  rl.close();
}

main();


















