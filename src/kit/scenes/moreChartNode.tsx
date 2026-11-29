import React from 'react';
import type {Theme} from '../tokens';
import {LollipopChart, type ChartEmphasis, type ChartSkin} from '../charts';
import {BulletChart, BumpChart, CalendarHeatmap, DumbbellChart, FlowChart, GaugeChart, HistogramChart, LabeledScatter, TreemapChart, type MoreChart} from '../charts/more';

export interface MoreChartCommon {frame: number; start: number; fps: number; theme: Theme; width: number; height: number; emphasis?: ChartEmphasis; skin?: ChartSkin; patterns?: boolean}

/** The chart node of a chartHeadline scene for the extra kinds (lollipop, dumbbell, bump, treemap, calendar, gauge, flow, histogram, bullet, scatter). */
export const moreChartNode = (c: MoreChart, common: MoreChartCommon): React.ReactNode => {
  switch (c.kind) {
    case 'lollipop': return <LollipopChart items={c.data} orientation={c.orientation} stem={c.stem} yFormat={c.format ?? 'int'} {...common} />;
    case 'dumbbell': return <DumbbellChart items={c.items} fromLabel={c.fromLabel} toLabel={c.toLabel} format={c.format} {...common} />;
    case 'bump': return <BumpChart x={c.x} series={c.series} {...common} />;
    case 'treemap': return <TreemapChart data={c.data} format={c.format} {...common} />;
    case 'calendar': return <CalendarHeatmap days={c.days} levels={c.levels} format={c.format} {...common} />;
    case 'gauge': return <GaugeChart label={c.label} value={c.value} min={c.min} max={c.max} target={c.target} format={c.format} shape={c.shape} {...common} />;
    case 'flow': return <FlowChart source={c.source} items={c.items} format={c.format} {...common} />;
    case 'histogram': return <HistogramChart values={c.values} bins={c.bins} range={c.range} format={c.format} {...common} />;
    case 'bullet': return <BulletChart items={c.items} format={c.format} {...common} />;
    case 'scatter': return <LabeledScatter items={c.items} xLabel={c.xLabel} yLabel={c.yLabel} format={c.format} xFormat={c.xFormat} {...common} />;
  }
};
