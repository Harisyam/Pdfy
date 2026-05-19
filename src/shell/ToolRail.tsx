import {
  MousePointer2,
  Hand,
  ZoomIn,
  Type,
  StickyNote,
  Highlighter,
  Pen,
  Square,
  Circle,
  Minus,
  ArrowRight,
  Spline,
  Stamp,
  ScanLine,
  Crop,
  Edit3,
  PenLine,
  ImagePlus,
  FileSignature,
  Ruler,
  CheckSquare,
  CircleDot,
  ListFilter,
  ListChecks,
  MousePointerClick,
  Calendar,
  Underline,
  Strikethrough,
  Waves,
} from 'lucide-react';
import { useStore } from '@/stores';
import { TOOL_GROUPS, type Tool } from '@/pillars/1-viewing/tools';
import { cn } from '@/lib/cn';
import { Tooltip } from '@/ui/Tooltip';

const ICONS: Record<Tool, React.ComponentType<any>> = {
  select: MousePointer2,
  hand: Hand,
  zoom: ZoomIn,
  text: Type,
  sticky: StickyNote,
  highlight: Highlighter,
  underline: Underline,
  strikeout: Strikethrough,
  squiggly: Waves,
  freetext: Type,
  rect: Square,
  ellipse: Circle,
  line: Minus,
  arrow: ArrowRight,
  polygon: Spline,
  polyline: Spline,
  ink: Pen,
  stamp: Stamp,
  signature: FileSignature,
  redact: ScanLine,
  crop: Crop,
  'measure-distance': Ruler,
  'measure-perimeter': Ruler,
  'measure-area': Ruler,
  'edit-text': Edit3,
  'edit-object': PenLine,
  'insert-image': ImagePlus,
  'form-text': Type,
  'form-check': CheckSquare,
  'form-radio': CircleDot,
  'form-dropdown': ListFilter,
  'form-listbox': ListChecks,
  'form-button': MousePointerClick,
  'form-signature': FileSignature,
};

const LABELS: Record<Tool, string> = {
  select: 'Select',
  hand: 'Pan',
  zoom: 'Zoom',
  text: 'Text',
  sticky: 'Sticky note',
  highlight: 'Highlight',
  underline: 'Underline',
  strikeout: 'Strike through',
  squiggly: 'Squiggly',
  freetext: 'Text box',
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  line: 'Line',
  arrow: 'Arrow',
  polygon: 'Polygon',
  polyline: 'Polyline',
  ink: 'Freehand',
  stamp: 'Stamp',
  signature: 'Sign',
  redact: 'Redact',
  crop: 'Crop pages',
  'measure-distance': 'Measure distance',
  'measure-perimeter': 'Measure perimeter',
  'measure-area': 'Measure area',
  'edit-text': 'Edit text',
  'edit-object': 'Edit images',
  'insert-image': 'Insert image',
  'form-text': 'Text field',
  'form-check': 'Checkbox',
  'form-radio': 'Radio',
  'form-dropdown': 'Dropdown',
  'form-listbox': 'List box',
  'form-button': 'Button',
  'form-signature': 'Signature field',
};

export function ToolRail() {
  const active = useStore((s) => s.tool.active);
  const setActive = useStore((s) => s.setActiveTool);

  return (
    <aside
      className="group/rail w-12 hover:w-44 transition-[width] duration-200 shrink-0 border-r border-ink-700 bg-ink-900/95 backdrop-blur flex flex-col py-2 overflow-y-auto overflow-x-hidden"
      data-testid="toolrail"
    >
      {TOOL_GROUPS.map((group, gi) => (
        <div key={group.id} className="flex flex-col gap-0.5 px-1.5">
          {gi > 0 && <div className="my-1 h-px bg-ink-700 mx-1" />}
          <div className="px-2 py-1 text-[9px] uppercase tracking-wider text-ink-500 opacity-0 group-hover/rail:opacity-100 transition-opacity">
            {group.label}
          </div>
          {group.tools.map((t) => {
            const Icon = ICONS[t] ?? MousePointer2;
            const isActive = active === t;
            return (
              <Tooltip key={t} label={LABELS[t]} side="right">
                <button
                  onClick={() => setActive(t)}
                  className={cn(
                    'flex items-center gap-2.5 px-2 py-1.5 rounded-md transition-colors text-left whitespace-nowrap',
                    isActive ? 'bg-accent-500/20 text-accent-300 shadow-sm shadow-accent-500/20' : 'text-ink-300 hover:bg-ink-700/70'
                  )}
                  data-tool={t}
                  aria-pressed={isActive}
                  aria-label={LABELS[t]}
                >
                  <Icon size={15} className="shrink-0" />
                  <span className="text-[12px] opacity-0 group-hover/rail:opacity-100 transition-opacity">{LABELS[t]}</span>
                </button>
              </Tooltip>
            );
          })}
        </div>
      ))}
    </aside>
  );
}
