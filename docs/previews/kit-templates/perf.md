### ranked countdown (Kit-Rank) render timing
| composition | size | frames | s/frame | budget |
|---|---|---|---|---|
| Kit-Rank-Demo-10 | 1920x1080 | 90 | 0.39 | 1.5 s (ok) |
| Kit-Rank-Demo-10 | 3840x2160 | 90 | 1.90 | report only |
| Kit-Rank-Demo-5 | 1920x1080 | 90 | 0.44 | 1.5 s (ok) |
| Kit-Rank-Demo-5 | 3840x2160 | 90 | 2.28 | report only |
| Kit-Rank-Demo-10-Vertical | 1080x1920 | 90 | 0.34 | 1.5 s (ok) |
| Kit-Rank-Demo-10-Vertical | 2160x3840 | 90 | 1.63 | report only |
| Kit-Rank-Demo-5-Vertical | 1080x1920 | 90 | 0.37 | 1.5 s (ok) |
| Kit-Rank-Demo-5-Vertical | 2160x3840 | 90 | 1.81 | report only |

Software GL, 2 workers, h264 incl. encode, after a warm-up; 90-frame clip starting just before #1 lands.
