import { execFile } from 'node:child_process';

export interface ToolStatus {
  available: boolean;
  version?: string;
  error?: string;
}

export interface OllamaStatus extends ToolStatus {
  /** True when the Ollama background service answered on this computer. */
  serverRunning: boolean;
  models?: string[];
}

export interface ToolReport {
  ffmpeg: ToolStatus;
  ffprobe: ToolStatus;
  ollama: OllamaStatus;
}

/** Runs a program with an argument ARRAY (never a shell string), so nothing can be injected. */
function run(command: string, args: string[], timeoutMs = 4000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      args,
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 1024 * 1024 },
      (error, stdout) => (error ? reject(error) : resolve(String(stdout))),
    );
  });
}

export async function probeCommand(command: string, args: string[] = ['-version']): Promise<ToolStatus> {
  try {
    const output = await run(command, args);
    const firstLine = output.split(/\r?\n/).find((line) => line.trim() !== '') ?? '';
    return { available: true, version: firstLine.trim() };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return {
      available: false,
      error: code === 'ENOENT' ? 'not installed or not on PATH' : 'found but failed to run',
    };
  }
}

export async function probeOllama(fetchImpl: typeof fetch = fetch): Promise<OllamaStatus> {
  const cli = await probeCommand('ollama', ['--version']);
  let serverRunning = false;
  let models: string[] | undefined;
  try {
    // Ollama's own local address. We only ever talk to 127.0.0.1.
    const response = await fetchImpl('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(1500) });
    if (response.ok) {
      const body = (await response.json()) as { models?: { name: string }[] };
      models = (body.models ?? []).map((m) => m.name);
      serverRunning = true;
    }
  } catch {
    // Not running - that is a normal, reportable state, not an error.
  }
  return { ...cli, serverRunning, ...(models ? { models } : {}) };
}

export async function probeTools(): Promise<ToolReport> {
  const [ffmpeg, ffprobe, ollama] = await Promise.all([
    probeCommand('ffmpeg'),
    probeCommand('ffprobe'),
    probeOllama(),
  ]);
  return { ffmpeg, ffprobe, ollama };
}
