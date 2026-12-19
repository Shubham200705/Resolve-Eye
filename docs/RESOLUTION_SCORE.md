# How the Resolution Score works

The Resolution Score (0–100) measures how well a place **handles problems once they are reported**. It does not measure how much people like the place, and it does not reward a place for having few complaints.

```
Score = Effectiveness × 40% + Speed × 30% + Responsiveness × 20% + Satisfaction × 10%
```

| Factor | Weight | What it measures |
| --- | --- | --- |
| **Effectiveness** | 40% | Was the problem actually solved? This comes from the reporter's rating. It counts as 0 when the reporter says the problem was not solved, and drops by 25% each time the complaint had to be reopened. |
| **Speed** | 30% | Time from report to resolution, compared with a target that depends on severity: critical 24 h, high 3 days, medium 7 days, low 14 days. Resolving within the target scores 100. The score falls to 0 at four times the target. Open complaints that are already past their target also count. This part makes up 60% of Speed; the reporters' speed rating makes up the other 40%. |
| **Responsiveness** | 20% | Time until management first acts: 100 within 24 h, falling to 0 at 7 days. Unanswered complaints count with their current waiting time. This part makes up 60% of Responsiveness; the reporters' rating makes up the other 40%. |
| **Satisfaction** | 10% | The reporters' overall satisfaction rating. |

## Labels

| Score | Label |
| --- | --- |
| 85 and above | Excellent |
| 70 to 84 | Good |
| 50 to 69 | Fair |
| Below 50 | Poor |

## Fairness rules

- A score is shown only after at least **5 complaints have reporter feedback**. Until then the place shows "Not enough data yet".
- Withdrawn complaints and complaints removed by moderators are excluded.
- Community support (the "me too" button) helps prioritise complaints but **never** changes the score.
- The score is calculated from anonymous facts. No reporter identity is involved.

The implementation is in [src/lib/scoring.ts](../src/lib/scoring.ts) and is covered by [src/lib/scoring.test.ts](../src/lib/scoring.test.ts).
