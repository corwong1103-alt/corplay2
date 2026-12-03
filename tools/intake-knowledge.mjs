import { createInterface } from 'node:readline';
import { intake } from '../knowledge/intake.mjs';

const rows = createInterface({input:process.stdin,crlfDelay:Infinity});
const segments = [];
const ids=new Set();
let lineNumber=0;
try {
  for await (const line of rows) {
    lineNumber++;
    if (!line.trim()) continue;
    const result = intake(JSON.parse(line));
    if (ids.has(result.segment_id)) throw new Error('Duplicate source locator.');
    if (segments.length>=5_000) throw new Error('Split intake into batches of at most 5,000 segments.');
    ids.add(result.segment_id);
    segments.push(result);
  }
  for (const segment of segments) process.stdout.write(JSON.stringify(segment)+'\n');
} catch (error) {
  console.error('Intake failed at line '+lineNumber+'. '+error.message);
  process.exitCode=1;
}
