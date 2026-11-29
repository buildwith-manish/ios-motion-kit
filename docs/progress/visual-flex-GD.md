# visual-flex GD

- [x] P8 gallery (tag `visual-flex-gallery-v1`, umbrella `visual-flex-v1`, commit 666c7a4)

## state / open items
- Gate: the user told this session to skip it. At the start these tags were missing: charts, motion, type, props (skins appeared later). `visual-flex-props-v1` and a P7 changelog fragment did not exist when the fragments were merged; if group GC adds `docs/changelog-fragments/vf-props.md`, merge it into the `visual-flex-v1` section of CHANGELOG.md.
- CI on 666c7a4 ([qa]): kit-main-ci all jobs green (typecheck + unit, QA gallery, iOS fidelity, Kit-Gallery contact sheet, scaffold, visual baselines unchanged). One fix round: the accent rule compared exact colours and flagged accent-tinted text; it now compares hue (25 degrees).
- Open: sub-part tags still missing when tagged: see the final message. `visual-flex-v1` was tagged with the gate overridden by the user.
- Contact sheet: CI artifact `gallery-contact-sheet`; per-scene iOS table in the job summary of `iOS fidelity`.
