/** Name kinds a project can select by plain JSON. Each part file (styles, skins, charts, layouts, motion, type, props) exports the valid names it owns. */
export type RegistryKind = 'look' | 'skin' | 'layout' | 'sceneType' | 'transition' | 'camera' | 'textStyle' | 'plate' | 'object' | 'introVariant';
export const REGISTRY_KINDS: readonly RegistryKind[] = ['look', 'skin', 'layout', 'sceneType', 'transition', 'camera', 'textStyle', 'plate', 'object', 'introVariant'];
/** What one part file exports: the names it adds per kind (omit a kind to add none). */
export type NameRegistry = Partial<Record<RegistryKind, readonly string[]>>;
