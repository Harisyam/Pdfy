export interface StampDef {
  id: string;
  label: string;
  color: string;
  category: 'standard' | 'sign-here' | 'dynamic';
}

export const BUILTIN_STAMPS: StampDef[] = [
  { id: 'approved', label: 'APPROVED', color: '#16a34a', category: 'standard' },
  { id: 'rejected', label: 'REJECTED', color: '#dc2626', category: 'standard' },
  { id: 'draft', label: 'DRAFT', color: '#2563eb', category: 'standard' },
  { id: 'final', label: 'FINAL', color: '#0ea5e9', category: 'standard' },
  { id: 'confidential', label: 'CONFIDENTIAL', color: '#dc2626', category: 'standard' },
  { id: 'for-public-release', label: 'FOR PUBLIC RELEASE', color: '#16a34a', category: 'standard' },
  { id: 'not-for-public-release', label: 'NOT FOR PUBLIC RELEASE', color: '#dc2626', category: 'standard' },
  { id: 'void', label: 'VOID', color: '#71717a', category: 'standard' },
  { id: 'sold', label: 'SOLD', color: '#dc2626', category: 'standard' },
  { id: 'reviewed', label: 'REVIEWED', color: '#2563eb', category: 'standard' },
  { id: 'received', label: 'RECEIVED', color: '#16a34a', category: 'standard' },
  { id: 'paid', label: 'PAID', color: '#16a34a', category: 'standard' },
  { id: 'sign-here', label: 'SIGN HERE', color: '#f59e0b', category: 'sign-here' },
  { id: 'initial-here', label: 'INITIAL HERE', color: '#f59e0b', category: 'sign-here' },
  { id: 'witness', label: 'WITNESS', color: '#f59e0b', category: 'sign-here' },
];
