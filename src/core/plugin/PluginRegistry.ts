import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface ToolDefinition {
  id: string;
  pillar: string;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
  cursor?: string;
  group?: string;
  description?: string;
}

export interface PanelDefinition {
  id: string;
  pillar: string;
  side: 'left' | 'right' | 'bottom';
  label: string;
  icon: LucideIcon;
  component: ComponentType;
}

export interface MenuItemDefinition {
  id: string;
  parent: 'file' | 'edit' | 'view' | 'tools' | 'help';
  label: string;
  shortcut?: string;
  command: string;
}

export interface CommandDefinition {
  id: string;
  label: string;
  handler: () => void | Promise<void>;
  undoable?: boolean;
  enabled?: () => boolean;
}

export interface PluginManifest {
  pillar: string;
  tools?: ToolDefinition[];
  panels?: PanelDefinition[];
  menuItems?: MenuItemDefinition[];
  commands?: CommandDefinition[];
}

class PluginRegistryImpl {
  private tools = new Map<string, ToolDefinition>();
  private panels = new Map<string, PanelDefinition>();
  private menus = new Map<string, MenuItemDefinition>();
  private commands = new Map<string, CommandDefinition>();
  private listeners = new Set<() => void>();

  register(manifest: PluginManifest) {
    for (const t of manifest.tools ?? []) this.tools.set(t.id, t);
    for (const p of manifest.panels ?? []) this.panels.set(p.id, p);
    for (const m of manifest.menuItems ?? []) this.menus.set(m.id, m);
    for (const c of manifest.commands ?? []) this.commands.set(c.id, c);
    this.emit();
  }

  unregister(pillar: string) {
    for (const [id, t] of this.tools) if (t.pillar === pillar) this.tools.delete(id);
    for (const [id, p] of this.panels) if (p.pillar === pillar) this.panels.delete(id);
    this.emit();
  }

  getTools() {
    return Array.from(this.tools.values());
  }
  getPanels(side?: PanelDefinition['side']) {
    const all = Array.from(this.panels.values());
    return side ? all.filter((p) => p.side === side) : all;
  }
  getMenus(parent?: MenuItemDefinition['parent']) {
    const all = Array.from(this.menus.values());
    return parent ? all.filter((m) => m.parent === parent) : all;
  }
  getCommand(id: string) {
    return this.commands.get(id);
  }
  runCommand(id: string) {
    const c = this.commands.get(id);
    if (!c) throw new Error(`Unknown command: ${id}`);
    if (c.enabled && !c.enabled()) return;
    return c.handler();
  }

  subscribe(l: () => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

export const PluginRegistry = new PluginRegistryImpl();
