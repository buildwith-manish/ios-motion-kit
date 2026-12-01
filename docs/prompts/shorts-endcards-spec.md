# Shorts end cards: original prompt

> Saved verbatim from the original task prompt (the access-token line is redacted).
> Note: this prompt refers to spec sections 1, 2, 3, 5, 6, 8 and the section 9 timeline table. Those sections are not part of this text.

Repo: buildwith-manish/ios-motion-kit, branch main. Read CLAUDE.md first.
Then read docs/prompts/shorts-endcards-spec.md sections 1, 2, 3, 5, 6, 8 and the timeline table in section 9. Also skim docs/reference/payranked-EndCard.tsx for content only.

TASK: build only the foundation of src/kit/shorts/. No React components yet.
Create:
1. tokens.ts: every raw number from section 8 at 1080 wide (canvas 1080x1920, safe zone x 60-1020 y 220-1500, radii, 8px grid spacing, panel padding 40, row height 84, type sizes, touch point 68, press scale 0.96, press dim, raise 2-3%, shadow values, blur caps). Raw numbers live ONLY here.
2. config.ts: the EndCardConfig type and props types from section 6 (no defaults, nothing PayRanked-specific).
3. timing.ts: typed per-variant timeline in seconds from the section 9 table, with named keys (headlineIn, panelIn, row1, row2, touchGlide, hover, press, release, resultStart, morphStart, morphEnd, settle, loopFade). Also export SHORT_END_SECONDS = 4, shortEndFrames(fps), secToFrame(sec, fps).
4. parts/contracts.ts: TYPES ONLY for the props of TouchPoint, PhonePanel, ThumbnailCard, HeadlineWords, LoopFade, Depth, so parallel sessions agree on them. All components take (frame, fps) or seconds, are pure, and accept a theme prop.
5. index.ts inside src/kit/shorts/ exporting the above.

Do NOT edit src/kit/index.ts, src/Root.tsx, CLAUDE.md, CHANGELOG.md. Do not run tsc.
Run: npm run kit:token-lint and npm run kit:sizeguard.
Commit "kit/shorts: foundation", git pull --rebase origin main, push.
Final reply: list every exported name and the exact timeline keys per variant.
Attach buildwith-manish/PayRanked-video3 as a second repo, or copy its EndCard.tsx (branch video-3-shorts, path src/video2/short/EndCard.tsx) into docs/reference/payranked-EndCard.tsx first. Read it before designing: it is the content and layout source. If neither is possible, work from the content section below and say so in your final reply.
