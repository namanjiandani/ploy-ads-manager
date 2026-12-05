
## Zone clean (edge density < 0.03): B upper | B mid | C upper | C mid | M upper || median edge density B upper | B mid | C upper | C mid
| gpt-2.6-sunburst | 2/9 | 3/9 | 0/6 | 0/6 | 1/6 || 0.075 | 0.0842 | 0.421 | 0.4732 |
| gpt-image-2 | 7/9 | 1/9 | 0/6 | 0/6 | 6/6 || 0.001 | 0.1184 | 0.2662 | 0.3578 |
| gemini-3-pro | 2/9 | 1/9 | 0/6 | 0/6 | 2/6 || 0.0747 | 0.1262 | 0.3728 | 0.4144 |
| nano-banana-2.1 | 4/9 | 2/9 | 0/6 | 0/6 | 2/6 || 0.0302 | 0.1016 | 0.3299 | 0.5231 |
| flux-3.1 | 7/9 | 2/6 | 0/6 | 0/6 | 3/6 || 0 | 0.0633 | 0.2932 | 0.397 |
| seedream-5.5 | 6/9 | 0/9 | 0/6 | 0/6 | 2/6 || 0.0235 | 0.1156 | 0.2394 | 0.3732 |

## Vision judge per zone (clean / intruded / cluttered / panel): B upper | B mid | C upper | C mid | M upper || usable = clean+intruded, B both zones
| gpt-2.6-sunburst | 0/2/0/7 (n=9) | 3/3/0/3 (n=9) | 0/0/6/0 (n=6) | 0/0/6/0 (n=6) | 1/1/0/4 (n=6) || clean 3/18, usable 8/18, panel 10/18 |
| gpt-image-2 | 4/4/0/1 (n=9) | 1/5/2/1 (n=9) | 0/3/3/0 (n=6) | 0/1/5/0 (n=6) | 5/0/0/1 (n=6) || clean 5/18, usable 14/18, panel 2/18 |
| gemini-3-pro | 2/0/0/7 (n=9) | 0/3/1/5 (n=9) | 0/1/5/0 (n=6) | 0/0/6/0 (n=6) | 1/3/0/2 (n=6) || clean 2/18, usable 5/18, panel 12/18 |
| nano-banana-2.1 | 6/3/0/0 (n=9) | 1/8/0/0 (n=9) | 0/3/3/0 (n=6) | 0/0/6/0 (n=6) | 2/3/0/1 (n=6) || clean 7/18, usable 18/18, panel 0/18 |
| flux-3.1 | 5/3/0/1 (n=9) | 0/3/0/3 (n=6) | 0/2/4/0 (n=6) | 0/0/6/0 (n=6) | 3/3/0/0 (n=6) || clean 5/15, usable 11/15, panel 4/15 |
| seedream-5.5 | 4/1/0/4 (n=9) | 0/2/1/6 (n=9) | 0/5/1/0 (n=6) | 0/0/6/0 (n=6) | 3/2/0/1 (n=6) || clean 4/18, usable 7/18, panel 10/18 |

Agreement, edge metric "clean" vs judge: metric clean & judge clean 23, metric clean & judge panel 7, metric clean & judge intruded/cluttered 7, metric not clean & judge clean 3, n=105

## Scrim applied by the compositor: B | C
| gpt-2.6-sunburst | 13/18 | 12/12 |
| gpt-image-2 | 10/18 | 12/12 |
| gemini-3-pro | 15/18 | 12/12 |
| nano-banana-2.1 | 12/18 | 12/12 |
| flux-3.1 | 8/15 | 12/12 |
| seedream-5.5 | 12/18 | 12/12 |

## Arm A text (incl. smoke): headline strict | CTA strict | both strict | headline loose | in safe zone | extra text
| gpt-2.6-sunburst | 10/10 | 10/10 | 10/10 | 10/10 | 10/10 | 0/10 |
| gpt-image-2 | 10/10 | 10/10 | 10/10 | 10/10 | 8/10 | 0/10 |
| gemini-3-pro | 10/10 | 10/10 | 10/10 | 10/10 | 5/10 | 0/10 |
| nano-banana-2.1 | 10/10 | 10/10 | 10/10 | 10/10 | 7/10 | 1/10 |
| flux-3.1 | 10/10 | 10/10 | 10/10 | 10/10 | 3/10 | 0/10 |
| seedream-5.5 | 10/10 | 10/10 | 10/10 | 10/10 | 9/10 | 1/10 |

## Unwanted text in text-free images (B, C, M raw)
| gpt-2.6-sunburst | 0/30 |
| gpt-image-2 | 0/30 |
| gemini-3-pro | 0/30 |
| nano-banana-2.1 | 2/30 |
| flux-3.1 | 0/27 |
| seedream-5.5 | 0/30 |

## Latency (s) and logged cost per generated image
| gpt-2.6-sunburst | p50 26.3 | range 21.2-70.8 | $0.0495 | edit p50 23.1 | native 1088x1920 | with warnings 0/40 |
| gpt-image-2 | p50 60.4 | range 53.4-120.2 | $0.1686 | edit p50 59.9 | native 1088x1920 | with warnings 0/40 |
| gemini-3-pro | p50 25.0 | range 22.5-31.8 | $0.1397 | edit p50 24.7 | native 1536x2752 | with warnings 0/40 |
| nano-banana-2.1 | p50 27.8 | range 20.8-40.1 | $0.0619 | edit p50 24.4 | native 1536x2752 | with warnings 0/40 |
| flux-3.1 | p50 5.3 | range 4.1-7.9 | $0.0242 | edit p50 5.5 | native 750x1333,1088x1920 | with warnings 0/37 |
| seedream-5.5 | p50 20.0 | range 15.3-25.4 | $0.0304 | edit p50 15.7 | native 1080x1920 | with warnings 0/40 |

## Product fidelity (vision judge vs packshot), faithful / minor / wrong: A | B+C | M (3 refs) | edits || wrong by product leopard | matcha | sienna
| gpt-2.6-sunburst | 7/3/0 (n=10) | 20/4/0 (n=24) | 4/2/0 (n=6) | 4/5/0 (n=9) || 0/14 | 0/13 | 0/13 |
| gpt-image-2 | 9/1/0 (n=10) | 10/11/3 (n=24) | 2/4/0 (n=6) | 4/4/1 (n=9) || 0/14 | 0/13 | 3/13 |
| gemini-3-pro | 7/1/2 (n=10) | 10/8/6 (n=24) | 2/4/0 (n=6) | 5/1/3 (n=9) || 0/14 | 0/13 | 8/13 |
| nano-banana-2.1 | 5/5/0 (n=10) | 15/9/0 (n=24) | 1/5/0 (n=6) | 5/4/0 (n=9) || 0/14 | 0/13 | 0/13 |
| flux-3.1 | 7/3/0 (n=10) | 11/7/3 (n=21) | 0/6/0 (n=6) | 4/4/0 (n=8) || 0/11 | 0/13 | 3/13 |
| seedream-5.5 | 5/2/3 (n=10) | 8/7/9 (n=24) | 2/2/2 (n=6) | 3/3/3 (n=9) || 1/14 | 0/13 | 13/13 |

1 ref (B upper r1-2): faithful 20/36, wrong 5/36 | 3 refs (M upper r1-2): faithful 11/36, wrong 2/36

## Edits
| gpt-2.6-sunburst | A new headline exact 3/3 | A CTA kept 3/3 | A change outside headline 0.085, 0.0422, 0.0652 | B re-render ms 338, 212, 240 | V-edit warmth 24.6, 35.9, 35.6 change 0.0675, 0.0445, 0.0496 zone clean 1/3 | V-reprompt warmth 25.6, 38.6, 24.7 change 0.1566, 0.102, 0.1315 zone clean 1/3 |
| gpt-image-2 | A new headline exact 3/3 | A CTA kept 3/3 | A change outside headline 0.0621, 0.0387, 0.0356 | B re-render ms 231, 191, 256 | V-edit warmth 28.2, 51.7, 41.5 change 0.0354, 0.0529, 0.038 zone clean 3/3 | V-reprompt warmth 21.5, 28.9, 16.8 change 0.15, 0.1316, 0.1623 zone clean 2/3 |
| gemini-3-pro | A new headline exact 3/3 | A CTA kept 3/3 | A change outside headline 0.0504, 0.0136, 0.024 | B re-render ms 547, 216, 233 | V-edit warmth 20.3, 52.6, 46.1 change 0.0248, 0.0246, 0.0549 zone clean 0/3 | V-reprompt warmth 15.1, 33.2, 12.3 change 0.2234, 0.1852, 0.2177 zone clean 0/3 |
| nano-banana-2.1 | A new headline exact 3/3 | A CTA kept 3/3 | A change outside headline 0.0254, 0.0216, 0.0474 | B re-render ms 322, 217, 257 | V-edit warmth 34.6, 57.6, 46.6 change 0.0654, 0.0637, 0.024 zone clean 0/3 | V-reprompt warmth 0.9, 24.9, 11.9 change 0.2761, 0.1694, 0.2317 zone clean 0/3 |
| flux-3.1 | A new headline exact 3/3 | A CTA kept 3/3 | A change outside headline 0.0282, 0.013, 0.0263 | B re-render ms 537, 214, 230 | V-edit warmth 69.4, 76.9, 48.1 change 0.0854, 0.1225, 0.0482 zone clean 2/3 | V-reprompt warmth 21.6, 24.8 change 0.1067, 0.1506 zone clean 1/2 |
| seedream-5.5 | A new headline exact 3/3 | A CTA kept 3/3 | A change outside headline 0.0063, 0.003, 0.0033 | B re-render ms 472, 207, 214 | V-edit warmth 20.4, 25.1, 36.7 change 0.015, 0.0744, 0.0764 zone clean 1/3 | V-reprompt warmth 14.1, 6.1, 24.3 change 0.2411, 0.239, 0.1878 zone clean 1/3 |
