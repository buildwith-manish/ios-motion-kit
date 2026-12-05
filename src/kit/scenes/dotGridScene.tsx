import React from 'react';
import {DotGrid} from '../charts/DotGridComponent';
import {safeRect, space, textStyle, unit} from '../tokens';
import {fitSceneTitle, type SceneTemplateProps} from './templates';
import type {DotGridSceneData} from './types';

export interface DotGridSceneProps extends SceneTemplateProps {
  scene: DotGridSceneData;
}

/** A title-safe, topic-neutral dot-count scene. Geometry and timing remain in the pure chart helper. */
export const DotGridScene: React.FC<DotGridSceneProps> = ({frame, start, theme, scene}) => {
  const safe = safeRect(theme, 'title');
  const u = unit(theme);
  const titleFont = fitSceneTitle(scene.title, safe.width, theme.type.title.size * u * 1.1, theme.type.body.size * u);
  const titleHeight = titleFont * 1.2;
  const gridTop = safe.top + titleHeight + space(theme, 5);
  const gridHeight = safe.top + safe.height - gridTop;
  if (!(gridHeight > 0)) throw new RangeError(`Scene "${scene.id}": dotGrid leaves no room for its grid inside the title-safe area`);

  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div data-kit-role="secondary" style={{position: 'absolute', left: safe.left, top: safe.top, width: safe.width, height: titleHeight, display: 'flex', alignItems: 'center'}}>
        <div style={{...textStyle(theme, 'title', {weight: 'bold'}), width: '100%', maxWidth: '100%', fontSize: titleFont, lineHeight: 1.08, overflowWrap: 'anywhere'}}>
          {scene.title}
        </div>
      </div>
      <DotGrid
        frame={frame}
        start={start}
        width={safe.width}
        height={gridHeight}
        rows={scene.rows}
        cols={scene.cols}
        lit={scene.lit}
        litIndices={scene.litIndices}
        reveal={scene.reveal}
        origin={scene.origin}
        seed={scene.seed}
        hollow={scene.hollow}
        questionIndices={scene.questionIndices}
        label={scene.label}
        format={scene.format}
        theme={theme}
        style={{position: 'absolute', left: safe.left, top: gridTop}}
      />
    </div>
  );
};
