import fs from 'node:fs';
import path from 'node:path';

const webNext = path.resolve('apps/web/.next');
const rootNext = path.resolve('.next');
const webPublic = path.resolve('apps/web/public');
const rootPublic = path.resolve('public');

// 1. Link .next
if (fs.existsSync(webNext)) {
  if (!fs.existsSync(rootNext)) {
    try {
      fs.symlinkSync(webNext, rootNext, 'junction');
      console.log('[link-build-output] Linked apps/web/.next -> .next');
    } catch (err) {
      console.log('[link-build-output] Symlink failed, falling back to copy:', err.message);
      fs.cpSync(webNext, rootNext, { recursive: true });
      console.log('[link-build-output] Copied apps/web/.next -> .next');
    }
  } else {
    console.log('[link-build-output] .next already exists at root');
  }
} else {
  console.warn('[link-build-output] apps/web/.next does not exist!');
}

// 2. Link public directory if missing
if (fs.existsSync(webPublic)) {
  if (!fs.existsSync(rootPublic)) {
    try {
      fs.symlinkSync(webPublic, rootPublic, 'junction');
      console.log('[link-build-output] Linked apps/web/public -> public');
    } catch (err) {
      console.log('[link-build-output] Symlink failed, falling back to copy:', err.message);
      fs.cpSync(webPublic, rootPublic, { recursive: true });
      console.log('[link-build-output] Copied apps/web/public -> public');
    }
  }
}
