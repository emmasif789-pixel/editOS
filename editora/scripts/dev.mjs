// Starts the backend and the frontend together and prints their output with a label.
import { spawn } from 'node:child_process';

const jobs = [
  ['server', ['run', 'dev', '-w', 'server']],
  ['client', ['run', 'dev', '-w', 'client']],
];

let shuttingDown = false;
const children = jobs.map(([name, args]) => {
  const child = spawn('npm', args, { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
  const tag = `[${name}] `;
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => {
      const lines = String(chunk).split(/\r?\n/).filter(Boolean);
      process.stdout.write(lines.map((l) => tag + l).join('\n') + '\n');
    });
  }
  child.on('exit', (code) => {
    if (!shuttingDown) console.log(`${tag}stopped (exit code ${code}). Shutting everything down.`);
    shutdown();
  });
  return child;
});

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (process.platform === 'win32') {
      // On Windows, npm starts child processes of its own, so kill the whole tree.
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    } else {
      child.kill();
    }
  }
  setTimeout(() => process.exit(0), 500);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
