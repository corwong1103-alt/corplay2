import { readFileSync } from 'node:fs';
import { castZiwei } from './ziwei.mjs';

try {
  const request = JSON.parse(readFileSync(0, 'utf8'));
  process.stdout.write(JSON.stringify(castZiwei(request)) + '\n');
} catch (error) {
  const inputError = error.code === 'E_ZIWEI_INPUT' || error instanceof SyntaxError;
  process.stdout.write(JSON.stringify({ status: 'error', code: inputError ? 'E_ZIWEI_INPUT' : 'E_ZIWEI_INTERNAL' }) + '\n');
  process.exitCode = 1;
}
