export type Tool =
  | 'select'
  | 'hand'
  | 'zoom'
  | 'text'
  | 'sticky'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'squiggly'
  | 'freetext'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'polygon'
  | 'polyline'
  | 'ink'
  | 'stamp'
  | 'signature'
  | 'redact'
  | 'crop'
  | 'measure-distance'
  | 'measure-perimeter'
  | 'measure-area'
  | 'edit-text'
  | 'edit-object'
  | 'insert-image'
  | 'form-text'
  | 'form-check'
  | 'form-radio'
  | 'form-dropdown'
  | 'form-listbox'
  | 'form-button'
  | 'form-signature';

export const TOOL_GROUPS: Array<{ id: string; label: string; tools: Tool[] }> = [
  { id: 'nav', label: 'Navigate', tools: ['select', 'hand', 'zoom'] },
  { id: 'edit', label: 'Edit', tools: ['edit-text', 'edit-object', 'insert-image'] },
  { id: 'annotate', label: 'Annotate', tools: ['sticky', 'freetext', 'highlight', 'underline', 'strikeout', 'squiggly', 'ink', 'stamp'] },
  { id: 'shapes', label: 'Shapes', tools: ['rect', 'ellipse', 'line', 'arrow', 'polygon', 'polyline'] },
  { id: 'forms', label: 'Forms', tools: ['form-text', 'form-check', 'form-radio', 'form-dropdown', 'form-listbox', 'form-button', 'form-signature'] },
  { id: 'secure', label: 'Secure', tools: ['signature', 'redact'] },
  { id: 'pages', label: 'Pages', tools: ['crop'] },
  { id: 'measure', label: 'Measure', tools: ['measure-distance', 'measure-perimeter', 'measure-area'] },
];
