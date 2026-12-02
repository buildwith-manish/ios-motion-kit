### ranked countdown (Kit-Rank) render timing
| composition | size | frames | s/frame | budget |
|---|---|---|---|---|
| Kit-Rank-Demo-10 | 1920x1080 | 90 | 0.37 | 1.5 s (ok) |
| Kit-Rank-Demo-10 | 3840x2160 | 90 | 1.66 | report only |
| Kit-Rank-Demo-5 | 1920x1080 | 90 | 0.40 | 1.5 s (ok) |
| Kit-Rank-Demo-5 | 3840x2160 | 90 | 2.02 | report only |
| Kit-Rank-Demo-10-Vertical | 1080x1920 | 90 | 0.31 | 1.5 s (ok) |
| Kit-Rank-Demo-10-Vertical | 2160x3840 | 90 | 1.43 | report only |
| Kit-Rank-Demo-5-Vertical | 1080x1920 | 90 | 0.33 | 1.5 s (ok) |
| Kit-Rank-Demo-5-Vertical | 2160x3840 | 90 | 1.58 | report only |

Software GL, 2 workers, h264 incl. encode, after a warm-up; 90-frame clip starting just before #1 lands.
