import {CHART_SKINS, type ChartSkin} from '../charts/skins';
import {LAYOUT_NAMES, type LayoutName} from '../layouts/types';
import {STYLE_PACKS, STYLE_PACK_NAMES} from '../styles/packs';
import type {Appearance} from '../styles/types';

/** Chart types drawn by the gallery (the base marks every skin applies to). */
export const GALLERY_CHARTS = ['line', 'area', 'bar', 'stacked', 'sector', 'waterfall'] as const;
export type GalleryChart = (typeof GALLERY_CHARTS)[number];
export const GALLERY_AXES = ['pack', 'skin', 'chart', 'layout'] as const;
export type GalleryAxis = (typeof GALLERY_AXES)[number];

/** One still of the gallery. `view` says what is drawn: a chart panel, or a stat scene in the cell's layout. */
export interface GalleryCell {
  id: string;
  axis: GalleryAxis;
  view: 'chart' | 'layout';
  pack: string;
  appearance: Appearance;
  /** undefined = the default look of the marks. */
  skin: ChartSkin | undefined;
  chart: GalleryChart;
  layout: LayoutName;
  label: string;
}

/** The baseline every sweep starts from: one axis changes per cell, the rest stay here. */
export const GALLERY_BASE = {pack: 'systemDark', chart: 'bar', layout: 'default'} as const;

export const GALLERY_BEAT_SECONDS = 1.5;
/** Seconds into a beat where the review still is taken (animations have settled). */
export const GALLERY_SAMPLE_OFFSET = 1.1;

const make = (axis: GalleryAxis, o: {pack?: string; skin?: ChartSkin; chart?: GalleryChart; layout?: LayoutName}): GalleryCell => {
  const pack = o.pack ?? GALLERY_BASE.pack;
  const chart = o.chart ?? GALLERY_BASE.chart;
  const layout = o.layout ?? GALLERY_BASE.layout;
  const key = axis === 'pack' ? pack : axis === 'skin' ? (o.skin as string) : axis === 'chart' ? chart : layout;
  return {id: `${axis}-${key}`, axis, view: axis === 'layout' ? 'layout' : 'chart', pack, appearance: STYLE_PACKS[pack].appearance, skin: o.skin, chart, layout, label: `${pack} / ${o.skin ?? 'default'} / ${axis === 'layout' ? 'stat' : chart} / ${layout}`};
};

/**
 * Pack x skin x chart type x layout as a one-factor sweep: every style pack, every skin, every chart type and every layout appears once,
 * each against the baseline of the other axes. (A full product would be thousands of stills and show nothing new: the axes are independent.)
 */
export const galleryCells = (): GalleryCell[] => [
  ...STYLE_PACK_NAMES.map((pack) => make('pack', {pack})),
  ...CHART_SKINS.map((skin) => make('skin', {skin})),
  ...GALLERY_CHARTS.map((chart) => make('chart', {chart})),
  ...LAYOUT_NAMES.map((layout) => make('layout', {layout})),
];

export const galleryBeatFrames = (fps: number): number => Math.round(GALLERY_BEAT_SECONDS * fps);
export const galleryFrames = (fps: number): number => galleryCells().length * galleryBeatFrames(fps);
/** One review time (seconds) per cell, in cell order. */
export const galleryTimes = (): number[] => galleryCells().map((_, i) => Math.round((i * GALLERY_BEAT_SECONDS + GALLERY_SAMPLE_OFFSET) * 10) / 10);
