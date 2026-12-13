// Step 9.10 item 5: no preview server may outlive the run that started it (each one holds memory). Who listens on the preview ports is read
// before the run and after it; only what was not there before is closed, by PID.
import { execFileSync } from 'node:child_process';

export const PREVIEW_PORTS = [4173, 4174];

/** The PIDs listening on `ports`, from the words of `netstat -ano` (Windows). */
export function listenersIn(netstat, ports) {
  const found = new Set();
  for (const line of netstat.split('\n')) {
    const [protocol, local, , state, pid] = line.trim().split(/\s+/);
    if (protocol !== 'TCP' || state !== 'LISTENING') continue;
    if (ports.some((port) => local.endsWith(`:${port}`))) found.add(Number(pid));
  }
  return [...found].sort((a, b) => a - b);
}

export const leftOver = (before, after) => after.filter((pid) => !before.includes(pid));

export function listeners(ports = PREVIEW_PORTS) {
  try {
    if (process.platform === 'win32') return listenersIn(execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' }) + execFileSync('netstat', ['-ano', '-p', 'tcpv6'], { encoding: 'utf8' }).replaceAll('TCPv6', 'TCP'), ports);
    return ports.flatMap((port) => execFileSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' }).split('\n').filter(Boolean).map(Number));
  } catch {
    return []; // nothing listens (lsof exits 1), or the tool is not there: there is nothing to close
  }
}

/** Closes what listens now and did not `before`; says each one. */
export function closeLeftOver(before, ports = PREVIEW_PORTS) {
  for (const pid of leftOver(before, listeners(ports))) {
    console.log(`closing a preview server left running (PID ${pid})`);
    try {
      process.kill(pid);
    } catch {
      // it ended by itself
    }
  }
}
