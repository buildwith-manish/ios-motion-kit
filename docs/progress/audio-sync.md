# audio-sync
- [x] CI green on main before start (86c18aa)
- [x] 1. docs/cues.md, cues.schema.json, cues_check.mjs (kit:cues-check)
- [x] 2. cues_import.mjs (kit:cues-import), config key cuesFile; vo_words.py kept as fallback
- [x] 3. timing/beats.ts snapToBeat + eventFrame, cuesJson.ts; tests/kit/audioSync.test.ts
- [x] 4. audio/eventSfx.ts eventCues (lead, per-kind gain, min spacing)
- [x] 5. demo Kit-AudioSync-Demo(+Vertical), CI QA row audiosync
- [x] [qa] push green (fix rounds 0/3, run on fbfda77)
- [x] tag audio-sync-v1
Open: no real cues.json in repo; format assumptions listed in docs/cues.md (ask owner for a sample).
