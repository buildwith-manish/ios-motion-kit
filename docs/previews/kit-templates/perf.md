### money breakdown (Kit-Money) render timing
| composition | style | size | frames | s/frame | budget |
|---|---|---|---|---|---|
| Kit-Money-Demo | waterfall | 1920x1080 | 90 | 0.27 | 1.5 s (ok) |
| Kit-Money-Demo | waterfall | 3840x2160 | 90 | 1.30 | report only |
| Kit-Money-Demo | donut | 1920x1080 | 90 | 0.26 | 1.5 s (ok) |
| Kit-Money-Demo | donut | 3840x2160 | 90 | 1.32 | report only |
| Kit-Money-Demo | stacked | 1920x1080 | 90 | 0.29 | 1.5 s (ok) |
| Kit-Money-Demo | stacked | 3840x2160 | 90 | 1.48 | report only |
| Kit-Money-Demo-Vertical | waterfall | 1080x1920 | 90 | 0.24 | 1.5 s (ok) |
| Kit-Money-Demo-Vertical | waterfall | 2160x3840 | 90 | 1.11 | report only |
| Kit-Money-Demo-Vertical | donut | 1080x1920 | 90 | 0.24 | 1.5 s (ok) |
| Kit-Money-Demo-Vertical | donut | 2160x3840 | 90 | 1.10 | report only |
| Kit-Money-Demo-Vertical | stacked | 1080x1920 | 90 | 0.25 | 1.5 s (ok) |
| Kit-Money-Demo-Vertical | stacked | 2160x3840 | 90 | 1.27 | report only |

Software GL, 2 workers, h264 incl. encode, after a warm-up; 90-frame clip per style (parts landing, the hero number rolling).
