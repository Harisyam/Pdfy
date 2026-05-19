export type FieldType = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'listbox' | 'button' | 'signature' | 'date' | 'barcode';

export interface FieldCommon {
  id: string;
  name: string; // hierarchical: parent.child.leaf
  type: FieldType;
  pageIndex: number;
  rect: { x: number; y: number; width: number; height: number };
  required?: boolean;
  readOnly?: boolean;
  tooltip?: string;
  defaultValue?: string | string[] | boolean;
  fontFamily?: string;
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
  border?: { color?: string; width?: number; style?: 'solid' | 'dashed' | 'beveled' | 'inset' | 'underline' };
  background?: string;
  /** AcroForm /AA dictionary: keystroke (K), format (F), validate (V), calculate (C). */
  actions?: {
    keystroke?: string;
    format?: string;
    validate?: string;
    calculate?: string;
  };
}

export interface TextField extends FieldCommon {
  type: 'text';
  multiline?: boolean;
  password?: boolean;
  maxLength?: number;
  formatCategory?: 'number' | 'percent' | 'date' | 'time' | 'special' | 'none';
  formatOptions?: Record<string, unknown>;
}

export interface CheckboxField extends FieldCommon {
  type: 'checkbox';
  exportValue?: string;
}

export interface RadioField extends FieldCommon {
  type: 'radio';
  groupName: string;
  exportValue: string;
}

export interface DropdownField extends FieldCommon {
  type: 'dropdown';
  options: Array<{ value: string; label: string }>;
  editable?: boolean;
}

export interface ListboxField extends FieldCommon {
  type: 'listbox';
  options: Array<{ value: string; label: string }>;
  multiSelect?: boolean;
}

export interface ButtonField extends FieldCommon {
  type: 'button';
  label: string;
  action?: { kind: 'submit' | 'reset' | 'js'; payload?: string };
}

export interface SignatureField extends FieldCommon {
  type: 'signature';
  signed?: boolean;
}

export interface DateField extends FieldCommon {
  type: 'date';
  format: string;
}

export interface BarcodeField extends FieldCommon {
  type: 'barcode';
  symbology: 'qr' | 'code128' | 'code39' | 'pdf417' | 'ean13';
  value: string;
}

export type FormField =
  | TextField
  | CheckboxField
  | RadioField
  | DropdownField
  | ListboxField
  | ButtonField
  | SignatureField
  | DateField
  | BarcodeField;
