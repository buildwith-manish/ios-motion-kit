import type React from 'react';
/** Layout variants for the main scene types. `default` keeps today's look (the scene template draws itself). */
export const LAYOUT_NAMES = ['default', 'hero', 'split', 'fullBleed', 'sidebar', 'stack'] as const;
export type LayoutName = (typeof LAYOUT_NAMES)[number];

/** The three delivery formats (same names as `video.project.json` `format`). */
export const LAYOUT_FORMATS = ['shorts', 'long', 'square'] as const;
export type LayoutFormat = (typeof LAYOUT_FORMATS)[number];

/** Slots a layout fills. Every slot carries a `data-kit-role` so layout lint and the scene budget run unchanged. */
export const SLOT_NAMES = ['title', 'hero', 'support', 'footer'] as const;
export type SlotName = (typeof SLOT_NAMES)[number];

/** Role written to `data-kit-role` per slot (budget: 1 hero, <= 3 secondary, <= 1 footer). */
export const SLOT_ROLE: Readonly<Record<SlotName, 'hero' | 'secondary' | 'footer'>> = {title: 'secondary', hero: 'hero', support: 'secondary', footer: 'footer'};

/** Rectangle relative to the title-safe rect, in canvas px. */
export interface SlotRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SlotPlacement extends SlotRect {
  align: 'start' | 'center';
}

/** Resolved geometry of one layout: slots that are absent are not drawn (a layout may skip `support`). */
export interface LayoutGeometry {
  layout: Exclude<LayoutName, 'default'>;
  format: LayoutFormat;
  /** true = a panel fills the whole safe rect and the slots sit inside it (fullBleed). */
  bleed: boolean;
  title: SlotPlacement;
  hero: SlotPlacement;
  support?: SlotPlacement;
  footer: SlotPlacement;
}

/** Scene-side content for the generic slot API. Charts and future scene types adopt layouts by filling these. */
export interface SlotContent {
  title?: React.ReactNode;
  hero: React.ReactNode;
  support?: React.ReactNode;
  footer?: React.ReactNode;
}

export interface LayoutIssue {
  level: 'warn' | 'error';
  message: string;
}
