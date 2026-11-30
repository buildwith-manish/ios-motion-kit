## intro-kit
- New `intro` module: `IntroSting` (variants `tile`, `bars`, `wordmark`) driven by a channelPack, `introTimeline`, `introSoundCues`, demos `Kit-Intro-Demo[-Vertical]`.
- New episode scene type `intro` (`variant`, `duration` 1.2-3.0 s, `hitAt`); reads the project's `channelPack`; unknown variants fail `kit:project-check` with the valid values.
- CI job `Intro mp4` uploads a preview render of `Kit-Intro-Demo` as an artifact.
- Migrating: nothing to change; additive. To use the scene, set `channelPack` in `video.project.json`; add sound with `introSoundCues` (the scene itself is silent).
