// The editors Open in editor can hand a file to, as data: the viewer's Settings lists them (editors.ts runs them).

export const EDITOR_IDS = ['vscode', 'cursor', 'zed'] as const;
export type EditorId = (typeof EDITOR_IDS)[number];

export const EDITOR_NAMES: Record<EditorId, string> = { vscode: 'VS Code', cursor: 'Cursor', zed: 'Zed' };

export const isEditorId = (value: unknown): value is EditorId => EDITOR_IDS.includes(value as EditorId);
