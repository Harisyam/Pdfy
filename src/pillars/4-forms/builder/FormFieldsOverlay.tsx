import { useMemo } from 'react';
import { useStore } from '@/stores';
import type { FormField } from '../types';

interface Props {
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

export function FormFieldsOverlay({ pageIndex, width, height, scale }: Props) {
  const fields = useStore((s) => s.forms.fields);
  const values = useStore((s) => s.forms.values);
  const setValue = useStore((s) => s.setFieldValue);
  const activeTool = useStore((s) => s.tool.active);

  const pageFields = useMemo(() => Object.values(fields).filter((f) => f.pageIndex === pageIndex), [fields, pageIndex]);

  const formToolActive = activeTool.startsWith('form-');
  // Hide field widgets while user is editing text/images so they don't clutter the page
  if (activeTool === 'edit-text' || activeTool === 'edit-object') return null;
  if (!pageFields.length && !formToolActive) return null;

  return (
    <div className="absolute inset-0" style={{ width, height, pointerEvents: 'none', zIndex: 2 }}>
      {pageFields.map((f) => (
        <FieldWidget key={f.id} field={f} scale={scale} value={values[f.id]} onChange={(v) => setValue(f.id, v)} />
      ))}
    </div>
  );
}

function FieldWidget({
  field,
  scale,
  value,
  onChange,
}: {
  field: FormField;
  scale: number;
  value: string | string[] | boolean | undefined;
  onChange: (v: string | string[] | boolean) => void;
}) {
  const style: React.CSSProperties = {
    position: 'absolute',
    left: field.rect.x * scale,
    top: field.rect.y * scale,
    width: field.rect.width * scale,
    height: field.rect.height * scale,
    pointerEvents: 'auto',
    border: `${field.border?.width ?? 1}px solid ${field.border?.color ?? '#3b82f6'}`,
    background: field.background ?? 'rgba(255,255,255,0.85)',
    fontSize: (field.fontSize ?? 11) * scale,
    fontFamily: field.fontFamily ?? 'Inter',
  };
  switch (field.type) {
    case 'text':
      return field.multiline ? (
        <textarea
          style={style}
          value={String(value ?? field.defaultValue ?? '')}
          onChange={(e) => onChange(e.target.value)}
          readOnly={field.readOnly}
          maxLength={field.maxLength}
          aria-label={field.tooltip ?? field.name}
        />
      ) : (
        <input
          type={field.password ? 'password' : 'text'}
          style={style}
          value={String(value ?? field.defaultValue ?? '')}
          onChange={(e) => onChange(e.target.value)}
          readOnly={field.readOnly}
          maxLength={field.maxLength}
          aria-label={field.tooltip ?? field.name}
        />
      );
    case 'checkbox':
      return (
        <label style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <input
            type="checkbox"
            checked={Boolean(value ?? field.defaultValue)}
            onChange={(e) => onChange(e.target.checked)}
            aria-label={field.tooltip ?? field.name}
          />
        </label>
      );
    case 'radio':
      return (
        <label style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <input
            type="radio"
            name={field.groupName}
            checked={value === field.exportValue}
            onChange={() => onChange(field.exportValue)}
            aria-label={field.tooltip ?? field.name}
          />
        </label>
      );
    case 'dropdown':
      return (
        <select style={style} value={String(value ?? field.defaultValue ?? '')} onChange={(e) => onChange(e.target.value)} aria-label={field.tooltip ?? field.name}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case 'listbox':
      return (
        <select style={style} multiple={field.multiSelect} value={Array.isArray(value) ? value : []} onChange={(e) => onChange(Array.from(e.target.selectedOptions).map((o) => o.value))} aria-label={field.tooltip ?? field.name}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case 'button':
      return (
        <button
          style={style}
          onClick={() => {
            if (field.action?.kind === 'reset') {
              // resetting handled by parent
            }
          }}
          aria-label={field.tooltip ?? field.name}
        >
          {field.label}
        </button>
      );
    case 'signature':
      return (
        <button style={style} className="text-[10px] text-accent-600" aria-label={field.tooltip ?? field.name}>
          {field.signed ? 'Signed' : 'Click to sign'}
        </button>
      );
    case 'date':
      return <input type="date" style={style} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} aria-label={field.tooltip ?? field.name} />;
    case 'barcode':
      return (
        <div style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'monospace' }}>
          [{field.symbology}] {field.value}
        </div>
      );
    default:
      return null;
  }
}
