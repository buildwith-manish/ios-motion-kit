# episode-compiler
- [x] src/kit/project: types, bind, presets (3), validate (checkEpisode), compile (compileEpisode, OrDraft), sample + demo
- [x] kit:project-check, kit:episode new|build, templates/episode, video template Root wired (scenes.json removed)
- [x] tests/kit/episode.test.ts (9), docs/episode.md, CLAUDE.md line, CHANGELOG, matrix entries (kit-main-ci, kit-pr) + sample check step in kit-pr
- fix round 1: QA times moved inside scene holds (36 s was 0.5 s into endCard)
- fix round 2: recap startRank (ranks 6-10 were numbered 1-5); contrast step prints its last 25 lines as an annotation
- fix round 3: valueChange needs title (page error "text is not iterable"): before-after sets it, validator+compiler check required fields per type
- [ ] [qa] push green (kit-main-ci AND kit-pr), tag episode-compiler-v1
