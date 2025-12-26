#!/usr/bin/env node

/**
 * Switch environment back to localhost
 * This resets the environment to use localhost URLs
 * 
 * Usage: node scripts/switch-to-localhost.js
 */

const fs = require('fs');
const path = require('path');

console.log('\n🔄 Switching to localhost configuration...\n');

// Update frontend .env.local
const frontendEnvPath = path.join(__dirname, '..', 'frontend', '.env.local');
let frontendEnv = '';

if (fs.existsSync(frontendEnvPath)) {
  frontendEnv = fs.readFileSync(frontendEnvPath, 'utf8');
}

// Update or add NEXT_PUBLIC_API_URL
if (frontendEnv.includes('NEXT_PUBLIC_API_URL=')) {
  frontendEnv = frontendEnv.replace(/NEXT_PUBLIC_API_URL=.*/g, 'NEXT_PUBLIC_API_URL=http://localhost:5000');
} else {
  frontendEnv += (frontendEnv ? '\n' : '') + 'NEXT_PUBLIC_API_URL=http://localhost:5000';
}

// Update or add NEXT_PUBLIC_SOCKET_URL
if (frontendEnv.includes('NEXT_PUBLIC_SOCKET_URL=')) {
  frontendEnv = frontendEnv.replace(/NEXT_PUBLIC_SOCKET_URL=.*/g, 'NEXT_PUBLIC_SOCKET_URL=http://localhost:5000');
} else {
  frontendEnv += '\nNEXT_PUBLIC_SOCKET_URL=http://localhost:5000';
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

// Update or add CORS_ORIGIN (reset to localhost only)
if (backendEnv.includes('CORS_ORIGIN=')) {
  backendEnv = backendEnv.replace(/CORS_ORIGIN=.*/g, 'CORS_ORIGIN=http://localhost:3000');
} else {
  backendEnv += (backendEnv ? '\n' : '') + 'CORS_ORIGIN=http://localhost:3000';
}

backendEnv = backendEnv.trim() + '\n';
fs.writeFileSync(backendEnvPath, backendEnv);
console.log('✓ Updated backend/.env');

console.log('\n✅ Switched to localhost configuration!\n');
console.log('Next steps:');
console.log('  1. Restart your backend server');
console.log('  2. Restart your frontend server');
console.log('  3. Access your app at: http://localhost:3000\n');

















