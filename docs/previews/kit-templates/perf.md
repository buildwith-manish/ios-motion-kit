### ranked countdown (Kit-Rank) render timing
| composition | size | frames | s/frame | budget |
|---|---|---|---|---|
| Kit-Rank-Demo-10 | 1920x1080 | 90 | 0.32 | 1.5 s (ok) |
| Kit-Rank-Demo-10 | 3840x2160 | 90 | 1.38 | report only |
| Kit-Rank-Demo-5 | 1920x1080 | 90 | 0.30 | 1.5 s (ok) |
| Kit-Rank-Demo-5 | 3840x2160 | 90 | 1.56 | report only |
| Kit-Rank-Demo-10-Vertical | 1080x1920 | 90 | 0.24 | 1.5 s (ok) |
| Kit-Rank-Demo-10-Vertical | 2160x3840 | 90 | 1.18 | report only |
| Kit-Rank-Demo-5-Vertical | 1080x1920 | 90 | 0.26 | 1.5 s (ok) |
| Kit-Rank-Demo-5-Vertical | 2160x3840 | 90 | 1.30 | report only |

Software GL, 2 workers, h264 incl. encode, after a warm-up; 90-frame clip starting just before #1 lands.
