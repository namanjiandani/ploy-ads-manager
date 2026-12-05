| Task | Model | Runs | Valid / pass | Total s (mean, min-max) | TTFT s (visible, mean) | $ per run (mean) | Notes |
|---|---|---|---|---|---|---|---|
| brand | anthropic/claude-fable-5.2 | 3 | 100% | 50.0 (44.3-60.0) | 36.2 | 0.2830 | core prop 3/3, holiday in kit 0/3 (in avoid 3), quotes not found 0, one-liner sim 0.92 |
| briefs | anthropic/claude-fable-5.2 | 3 | 100% | 117.9 (106.1-136.1) | 27.6 | 0.3925 | 3 distinct angles 3/3, over limit H0/C0/S0, price wrong 0, price malformed 0, hype 0 |
| chat | anthropic/claude-fable-5.2 | 3 | 100% | 22.0 (21.4-22.9) | 3.3 | 0.1734 | ok · ok · ok; first ad showed price 3/3 |
| brand | anthropic/claude-haiku-5.5 | 3 | 100% | 12.6 (11.4-14.5) | 9.9 | 0.0030 | core prop 3/3, holiday in kit 3/3 (in avoid 0), quotes not found 0, one-liner sim 0.53 |
| briefs | anthropic/claude-haiku-5.5 | 3 | 100% | 32.0 (31.2-32.7) | 5.3 | 0.0031 | 3 distinct angles 3/3, over limit H0/C0/S4, price wrong 0, price malformed 0, hype 0 |
| chat | anthropic/claude-haiku-5.5 | 3 | 100% | 7.4 (6.5-8.4) | 0.9 | 0.0019 | ok · ok · ok; first ad showed price 3/3 |
| brand | openai/gpt-6.2-astra | 3 | 100% | 9.8 (9.1-10.5) | 2.6 | 0.0605 | core prop 3/3, holiday in kit 0/3 (in avoid 1), quotes not found 0, one-liner sim 0.83 |
| briefs | openai/gpt-6.2-astra | 3 | 100% | 36.1 (34.8-38.4) | 2.2 | 0.0874 | 3 distinct angles 3/3, over limit H0/C0/S0, price wrong 0, price malformed 0, hype 0 |
| chat | openai/gpt-6.2-astra | 3 | 67% | 17.8 (14.7-21.2) | 1.8 | 0.0409 | ok · feedbackPriceKept,feedbackAskedAgain · ok; first ad showed price 0/3 |
| brand | openai/gpt-6-luna | 3 | 100% | 5.6 (5.0-5.9) | 3.0 | 0.0009 | core prop 3/3, holiday in kit 1/3 (in avoid 0), quotes not found 0, one-liner sim 0.67 |
| briefs | openai/gpt-6-luna | 3 | 100% | 14.3 (12.0-16.2) | 2.4 | 0.0017 | 3 distinct angles 3/3, over limit H0/C0/S0, price wrong 0, price malformed 0, hype 0 |
| chat | openai/gpt-6-luna | 3 | 100% | 5.4 (5.2-5.9) | 0.7 | 0.0007 | ok · ok · ok; first ad showed price 3/3 |
| brand | google/gemini-4-carbon | 3 | 100% | 17.1 (16.4-18.3) | 5.8 | 0.0550 | core prop 3/3, holiday in kit 0/3 (in avoid 0), quotes not found 0, one-liner sim 0.49 |
| briefs | google/gemini-4-carbon | 3 | 100% | 74.2 (65.7-79.0) | 18.2 | 0.0965 | 3 distinct angles 3/3, over limit H0/C0/S0, price wrong 0, price malformed 5, hype 0 |
| chat | google/gemini-4-carbon | 3 | 100% | 60.7 (50.0-66.1) | 13.0 | 0.0782 | ok · ok · ok; first ad showed price 3/3 |
| brand | google/gemini-4-hydrogen | 3 | 100% | 29.3 (26.8-31.7) | 26.0 | 0.0501 | core prop 3/3, holiday in kit 3/3 (in avoid 0), quotes not found 0, one-liner sim 0.74 |
| briefs | google/gemini-4-hydrogen | 3 | 100% | 61.5 (55.8-66.8) | 16.8 | 0.0794 | 3 distinct angles 2/3, over limit H0/C0/S0, price wrong 0, price malformed 0, hype 0 |
| chat | google/gemini-4-hydrogen | 3 | 100% | 15.2 (14.3-16.0) | 3.1 | 0.0293 | ok · ok · ok; first ad showed price 3/3 |
