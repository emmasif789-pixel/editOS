export interface ToolStatus {
  available: boolean;
  version?: string;
  error?: string;
}
export interface OllamaStatus extends ToolStatus {
  serverRunning: boolean;
  models?: string[];
}
export interface Health {
  status: 'ok';
  time: string;
  tools: { ffmpeg: ToolStatus; ffprobe: ToolStatus; ollama: OllamaStatus };
}

export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  const response = await fetch('/api/health', signal ? { signal } : undefined);
  if (!response.ok) throw new Error(`The local engine answered with an error (HTTP ${response.status}).`);
  return (await response.json()) as Health;
}
