# Hybrid ads spike: numbers

Calls logged: 37. Total spend: $1.86.

## Per call

| Step | n | mean $ | mean s | p50 s | max s |
|---|---|---|---|---|---|
| baseline | 6 | 0.0498 | 28.7 | 28.1 | 33.4 |
| scene | 12 | 0.0433 | 23.5 | 25.8 | 30.3 |
| relight | 12 | 0.0544 | 29.9 | 29.1 | 35.7 |
| cutout | 1 | 0.0580 | 15.9 | 15.9 | 15.9 |

## Per ad

| Pipeline | image calls | mean $ | mean s (sequential) | p50 s |
|---|---|---|---|---|
| Today (Sunburst, text drawn by the model), before OCR | 1 | 0.0498 | 28.7 | 28.1 |
| Hybrid: scene + relight + layout | 2 | 0.0977 | 53.7 | 57.1 |
| Hybrid without the relight call | 1 | 0.0433 | 23.5 | 25.8 |

Layout (Satori + resvg + sharp composite) per ad: mean 308 ms.

## Relight edit: change inside the product mask

Mean absolute RGB difference (0-255) between the composite and the relit image, share of product pixels moved by more than 40 levels, the same mean outside the product (the scene), and the mean per-channel gain the final keeps.

| Ad | product mean abs | product px > 40 | scene mean abs | gain R/G/B |
|---|---|---|---|---|
| gingerbread:panel | 23 | 13.3% | 7.8 | 0.955 / 0.908 / 0.87 |
| gingerbread:callouts | 19.1 | 11.1% | 2.8 | 0.968 / 0.927 / 0.922 |
| java:panel | 14.5 | 3% | 6.3 | 1.281 / 1.219 / 1.119 |
| gingerbread:review | 21.5 | 11% | 7.4 | 0.962 / 0.906 / 0.875 |
| gingerbread:scrim | 25.5 | 14.4% | 10.3 | 0.947 / 0.884 / 0.833 |
| java:scrim | 11.6 | 2.2% | 9.4 | 1.184 / 1.102 / 0.975 |
| java:callouts | 13.5 | 2.7% | 2.7 | 1.184 / 1.181 / 1.147 |
| java:review | 12.2 | 3.2% | 8.7 | 1.136 / 1.079 / 0.994 |
| sanddollar:panel | 16.5 | 5.3% | 12.5 | 0.947 / 0.922 / 0.902 |
| sanddollar:scrim | 24.4 | 12.8% | 11.3 | 0.917 / 0.888 / 0.867 |
| sanddollar:callouts | 23.3 | 11.1% | 3.3 | 0.928 / 0.888 / 0.859 |
| sanddollar:review | 19.7 | 10.5% | 7.4 | 0.953 / 0.913 / 0.877 |
| **mean** | 18.7 | 8.4% | 7.5 | |

## Cutouts

| Product | method | ms | $ | opaque px | partial px | note |
|---|---|---|---|---|---|---|
| gingerbread | flood | 63 | 0 | 237069 | 18402 |  |
| gingerbread | isnet | 1970 | 0 | 147346 | 166026 | vs flood: mean abs 68.5, 64.1% > 40 |
| gingerbread | hull | 2116 | 0 | 298557 | 5842 |  |
| gingerbread | mai-image-2.7 | - | 0 | 1572864 | 0 | vs flood: mean abs 63.7, 53.8% > 40 |
| java | flood | 53 | 0 | 292190 | 4947 |  |
| java | isnet | 1381 | 0 | 290441 | 10463 | vs flood: mean abs 5, 2.2% > 40 |
| java | hull | 1496 | 0 | 292652 | 5760 |  |
| java | mai-image-2.7 | - | 0 | 1572864 | 0 | vs flood: mean abs 81.9, 58.3% > 40 |
| sanddollar | flood | 58 | 0 | 271314 | 6934 |  |
| sanddollar | isnet | 1459 | 0 | 195165 | 129373 | vs flood: mean abs 48.6, 48.2% > 40 |
| sanddollar | hull | 1588 | 0 | 296072 | 5531 |  |
| sanddollar | mai-image-2.7 | - | 0 | 1572864 | 0 | vs flood: mean abs 40.5, 44.7% > 40 |
