import React, {createContext, useContext, useState} from 'react';
import {Img, staticFile} from 'remotion';
import type {Theme} from '../tokens';
import {placeholderFor} from './placeholder';
import {MissingAssetError, assetPath, type AssetKind} from './registry';
import type {PhotoSource} from './types';

const PhotoSourceContext = createContext<PhotoSource>('assets');

/** Chooses where photos come from for everything below. Default 'assets' (fetched files); 'placeholder' draws synthetic images in code. */
export const PhotoSourceProvider: React.FC<{source: PhotoSource; children?: React.ReactNode}> = ({source, children}) => (
  <PhotoSourceContext.Provider value={source}>{children}</PhotoSourceContext.Provider>
);
export const usePhotoSource = (): PhotoSource => useContext(PhotoSourceContext);

/** Image for a registered name. A file that cannot be loaded throws MissingAssetError with the fix in the message. */
export const AssetImage: React.FC<{kind: AssetKind; name: string; theme: Theme; style?: React.CSSProperties}> = ({kind, name, theme, style}) => {
  const source = usePhotoSource();
  const [failed, setFailed] = useState(false);
  const src = source === 'placeholder' ? placeholderFor(kind, name, theme) : staticFile(assetPath(kind, name));
  if (failed) throw new MissingAssetError(kind, name);
  return <Img src={src} style={style} onError={() => setFailed(true)} />;
};
