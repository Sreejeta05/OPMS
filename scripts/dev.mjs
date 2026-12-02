import { spawn } from 'node:child_process';

const processes = [];

function startService(name, args, colorCode) {
  const child = spawn('npm', args, {
    stdio: 'pipe',
    shell: process.platform === 'win32',
    env: process.env,
  });

  const prefix = `\x1b[${colorCode}m[${name}]\x1b[0m`;

  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim()) console.log(`${prefix} ${line}`);
    }
  });

  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim()) console.error(`${prefix} ${line}`);
    }
  });

  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`${prefix} exited with code ${code}`);
    }
  });

  processes.push(child);
  return child;
}

console.log('Starting OPMS Backend and Frontend...');
startService('backend', ['run', 'dev', '--prefix', 'backend'], '36');
startService('frontend', ['run', 'dev', '--prefix', 'frontend'], '35');

function shutdown() {
  console.log('\nStopping OPMS services...');
  for (const child of processes) {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
