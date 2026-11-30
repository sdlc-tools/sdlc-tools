#!/usr/bin/env node
import { homedir } from 'node:os';
import process from 'node:process';
import { createInterface } from 'node:readline';
import { TOKEN_ENV } from './session.js';
import { readTokenFile } from './token-file.js';

const [expectedHost, operation] = process.argv.slice(2);
if (operation === 'get' && expectedHost) {
  const fields = new Map<string, string>();
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of input) {
    if (!line) break;
    const separator = line.indexOf('=');
    if (separator > 0) fields.set(line.slice(0, separator), line.slice(separator + 1));
  }
  const username = fields.get('username');
  if (
    fields.get('protocol') === 'https' &&
    fields.get('host') === expectedHost &&
    username &&
    !/[\r\n\0]/.test(username)
  ) {
    try {
      const file = await readTokenFile(homedir(), process.platform);
      const token = file
        ? file.origin === `https://${expectedHost}`
          ? file.token
          : undefined
        : process.env[TOKEN_ENV];
      if (token && !/[\r\n\0]/.test(token)) {
        process.stdout.write(`username=${username}\npassword=${token}\n\n`);
      }
    } catch {
      process.stderr.write('Cannot read the configured Forgejo token file.\n');
      process.stdout.write('quit=true\n\n');
    }
  }
}
