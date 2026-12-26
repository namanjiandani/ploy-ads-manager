# Research: one file per research question, findings with source links.

## Explainers

Some research and spike docs have a visual explainer published as a Claude
artifact. Link it near the top of the doc it explains, under the doc's
header links:

```
- Explainer: [Title](https://claude.ai/artifact/...) (Claude artifact, YYYY-MM-DD)
```

Usually store only the link. A few explainers also have a standalone HTML
copy in [../explainers/](../explainers/) that opens without a claude.ai
sign-in; it is a snapshot, so re-export it after republishing. The doc stays
the source of truth; if the two disagree, fix the doc and republish the
explainer.

| Doc | Explainer |
|---|---|
| [extraction.md](extraction.md) | [How Extraction Works](https://claude.ai/artifact/9tsyNQawaNBx5Pbu65zXSs) |
| [image-gen.md](image-gen.md) | [How Image Generation Works](https://claude.ai/artifact/7fY62oAj2fcWNQdC8htLqv) |
| [../decisions.md](../decisions.md) (D1, #10) | [Ads Manager Decisions](https://claude.ai/artifact/D7a835jPr8Uj8BWzvjuPhj) |
| [../spec.md](../spec.md) (D2, #4) | [Ads Manager Wireframes](https://claude.ai/artifact/YZgghX2e62uHREuSX2pVA4) |
| [ad-anatomy.md](ad-anatomy.md) | [9:16 Ad Anatomy](https://claude.ai/artifact/TSRa2qHH8Csk3bRtgn1aBe) |
| [ui-craft.md](ui-craft.md) (R6, #57) | [UI Craft Research](https://claude.ai/artifact/93Jmm1qSnn4H5twGYq9JGF), mocks: [UI Craft Before/After](https://claude.ai/artifact/Wy4e4DnW7e3TkyuS2fK83r) |
| [brand-product-ad.md](brand-product-ad.md) (R10) | Mocks: [Brand → Product → Ad mocks](https://claude.ai/artifact/1cxabkagTfSJ4Y9wYf7GCf) |
| [../ai-audit.md](../ai-audit.md) (R10 audit) | [Ploy AI System Map](https://claude.ai/artifact/12kv7F1tAvpSxCBBjBfvv3) |
| [model-selection.md](model-selection.md) (AI polish, Tracks 1-4) | [Ploy Model Selection](https://claude.ai/artifact/Mi7MyF86KHHuTpRPiRQwCm) ([HTML](../explainers/ploy-model-selection.html)) |
| [../how-it-works.md](../how-it-works.md) (founder interview) | [Ploy Ads Manager architecture](https://claude.ai/artifact/WSk3e9RfLKHKawy3jb3XiU) ([HTML](../explainers/ploy-architecture.html)) |
| [../decisions.md](../decisions.md) (founder interview) | [Ploy technical decisions](https://claude.ai/artifact/Jz3koL89PXHAen1FhVbv61) ([HTML](../explainers/ploy-technical-decisions.html)) |
| [../note.md](../note.md) (founder interview) | [Ploy product decisions](https://claude.ai/artifact/Mpq2RTLAi2Hi5kJeTasoZM) ([HTML](../explainers/ploy-product-decisions.html)) |
| [dark-theme.md](dark-theme.md) | Mocks: [Ploy dark theme mocks](https://claude.ai/artifact/XLBCVnuN9yKg3y85zaGr44) |
| [features-to-keep.md](features-to-keep.md) (campaign flow) | Prototype: [Campaign flow prototype](https://claude.ai/artifact/4V7cuJPtNpRHScQLYR79ZZ) ([source](../../spikes/pomelli-flow/)) |

[picture-test.md](picture-test.md) (R11 D14): which image model draws a picture the text layer can sit on. No explainer.

[campaign-routes.md](campaign-routes.md) (R12): what differs between opening a suggested campaign and writing your own, in Pomelli and in ours. No explainer.

[pomelli-photoshoot.md](pomelli-photoshoot.md) (R13): how Pomelli makes product pictures from templates, step by step. No explainer.

[product-templates.md](product-templates.md) (R13): do our 12 templates leave room for a headline on real products? No explainer.

[test-brands.md](test-brands.md): ten more stores to test with, what each one stresses, and all 120 ads the default flow made for them ([HTML](../explainers/ten-brands-default-flow.html)).

[store-photos.md](store-photos.md): can an ad be the store's own photo with only the words added? No explainer.
