export interface RouteDef {
  path: string;
  label: string;
  /** The roadmap phase in which this page becomes functional. null = already functional. */
  phase: number | null;
  summary: string;
  willDo: string[];
}

export const ROUTES: RouteDef[] = [
  { path: 'dashboard', label: 'Dashboard', phase: null, summary: 'Your active brand and recent work at a glance.', willDo: [] },
  {
    path: 'brand-profile',
    label: 'Brand Profile',
    phase: null,
    summary: 'Tell Editora who the brand is, so every recommendation fits it.',
    willDo: ['Create, edit and save brand profiles', 'Record voice, audience, restrictions and approved claims', 'Export and restore your data'],
  },
  {
    path: 'trend-intelligence',
    label: 'Trend Intelligence',
    phase: 3,
    summary: 'Collect references and understand their creative structure.',
    willDo: ['Submit links, screenshots, transcripts and metrics you provide', 'Separate your information from AI interpretation', 'Classify hooks, formats and editing rhythm'],
  },
  {
    path: 'opportunity-library',
    label: 'Opportunity Library',
    phase: 4,
    summary: 'Decide what is worth making: Create, Adapt, Skip, or Need more information.',
    willDo: ['Score each opportunity with a transparent, deterministic framework', 'Show the reasoning behind every score', 'Recommend doing nothing when that is the honest answer'],
  },
  {
    path: 'creative-studio',
    label: 'Creative Studio',
    phase: 5,
    summary: 'Turn an approved opportunity into an original creative brief.',
    willDo: ['Generate hooks, scripts and shot lists', 'Offer genuinely different concepts', 'Require your approval before production'],
  },
  {
    path: 'video-editor',
    label: 'Video Editor',
    phase: 6,
    summary: 'Edit your own footage and export a real MP4.',
    willDo: ['Trim, reorder and resize clips for 9:16, 16:9 and 1:1', 'Add text, subtitles, a logo and audio', 'Export and verify the MP4 with FFmpeg'],
  },
  {
    path: 'projects',
    label: 'Projects',
    phase: 7,
    summary: 'Follow each idea from reference to finished video.',
    willDo: ['Link brand, trend, concept and video in one project', 'Re-open and re-export earlier work'],
  },
  { path: 'settings', label: 'Settings', phase: null, summary: 'Check the local engine and your stored data.', willDo: [] },
];

export const DEFAULT_PATH = 'dashboard';

/** Turns "#/video-editor" into "video-editor". Unknown values fall back to the dashboard. */
export function pathFromHash(hash: string): string {
  const path = hash.replace(/^#\/?/, '');
  return ROUTES.some((r) => r.path === path) ? path : DEFAULT_PATH;
}
