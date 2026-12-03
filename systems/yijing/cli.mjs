import { readFileSync } from 'node:fs';
import { castDivination } from './cast.mjs';

try {
  const input = JSON.parse(readFileSync(0,'utf8'));
  process.stdout.write(JSON.stringify(castDivination(input))+'\n');
} catch (error) {
  const inputError = error.code === 'E_DIVINATION_INPUT' || error instanceof SyntaxError;
  process.stdout.write(JSON.stringify({ status:'error', code:inputError ? 'E_DIVINATION_INPUT' : 'E_DIVINATION_INTERNAL' })+'\n');
  process.exitCode = 1;
}
