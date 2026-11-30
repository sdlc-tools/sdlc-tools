import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { CliError } from '@sdlc-tools/core';

export const TOKEN_FILE = '~/.sdlc-tools/forgejo.json';

function invalidFile(): CliError {
  return new CliError('auth', `Cannot use ${TOKEN_FILE}.`, {
    code: 'invalid_token_file',
    next: ['Use a private regular file containing an HTTPS origin and a personal access token.'],
  });
}

export async function readTokenFile(
  home: string,
  platform: NodeJS.Platform,
): Promise<{ origin: string; token: string } | undefined> {
  const path = join(home, '.sdlc-tools', 'forgejo.json');
  const file = await open(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  ).catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw invalidFile();
  });
  if (!file) return undefined;

  try {
    const info = await file.stat();
    if (!info.isFile() || (platform !== 'win32' && (info.mode & 0o077) !== 0)) {
      throw invalidFile();
    }
    const raw: unknown = JSON.parse(await file.readFile('utf8'));
    if (typeof raw !== 'object' || raw === null) throw invalidFile();
    const { origin, token } = raw as Record<string, unknown>;
    if (typeof origin !== 'string' || typeof token !== 'string' || !token || /[\s\0]/.test(token)) {
      throw invalidFile();
    }
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.origin !== origin) throw invalidFile();
    return { origin, token };
  } catch {
    throw invalidFile();
  } finally {
    await file.close();
  }
}

export async function requireKeychainMode(home: string, platform: NodeJS.Platform): Promise<void> {
  if (await readTokenFile(home, platform)) {
    throw new CliError('auth', `Manage the personal access token in ${TOKEN_FILE}.`, {
      code: 'token_file_active',
    });
  }
}
