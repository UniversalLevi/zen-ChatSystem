#!/usr/bin/env node

/**
 * Update environment variables with Cloudflare Tunnel URLs
 * Usage: node scripts/update-cloudflared-env.js <frontend-url> <backend-url>
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);

if (args.length < 2) {
  console.error('Usage: node scripts/update-cloudflared-env.js <frontend-url> <backend-url>');
  console.error('Example: node scripts/update-cloudflared-env.js https://abc-123.trycloudflare.com https://def-456.trycloudflare.com');
  process.exit(1);
}

const frontendUrl = args[0].replace(/\/$/, '');
const backendUrl = args[1].replace(/\/$/, '');

console.log(`\nUpdating environment files:`);
console.log(`Frontend URL: ${frontendUrl}`);
console.log(`Backend URL: ${backendUrl}\n`);

// Update frontend .env.local
const frontendEnvPath = path.join(__dirname, '..', 'frontend', '.env.local');
let frontendEnv = '';

if (fs.existsSync(frontendEnvPath)) {
  frontendEnv = fs.readFileSync(frontendEnvPath, 'utf8');
}

if (frontendEnv.includes('NEXT_PUBLIC_API_URL=')) {
  frontendEnv = frontendEnv.replace(/NEXT_PUBLIC_API_URL=.*/g, `NEXT_PUBLIC_API_URL=${backendUrl}`);
} else {
  frontendEnv += (frontendEnv ? '\n' : '') + `NEXT_PUBLIC_API_URL=${backendUrl}`;
}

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

const corsOrigin = `http://localhost:3000,${frontendUrl}`;
if (backendEnv.includes('CORS_ORIGIN=')) {
  backendEnv = backendEnv.replace(/CORS_ORIGIN=.*/g, `CORS_ORIGIN=${corsOrigin}`);
} else {
  backendEnv += (backendEnv ? '\n' : '') + `CORS_ORIGIN=${corsOrigin}`;
}

backendEnv = backendEnv.trim() + '\n';
fs.writeFileSync(backendEnvPath, backendEnv);
console.log('✓ Updated backend/.env');

console.log('\n✅ Environment files updated successfully!');
console.log('\n⚠️  IMPORTANT: Next.js requires a server restart to pick up env variables!');
console.log('\nNext steps:');
console.log('  1. Stop your frontend server (Ctrl+C)');
console.log('  2. Restart your frontend server: cd frontend && npm run dev');
console.log('  3. Restart your backend server (Ctrl+C and restart)');
console.log(`  4. Access your app at: ${frontendUrl}`);
console.log('\n💡 Tip: To switch back to localhost, run:');
console.log('   node scripts/switch-to-localhost.js');
console.log('   (And restart both servers again)\n');


















