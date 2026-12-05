# R4: Vercel AI SDK, AI Gateway, AI Elements

Issue #9. All pages read live on **2026-12-04**. Package versions from the npm registry on the same day.
Facts are linked to the page they came from. Where two official pages disagree, both are noted.

## TL;DR

- **AI SDK is on v7** (`ai@7.1.1`, `@ai-sdk/react@4.0.196`, `@ai-sdk/gateway@4.0.163`). v7 is ESM-only, Node 22+, and renamed a lot (`onFinish`→`onEnd`, `stepCountIs`→`isStepCount`, `system`→`instructions`, `needsApproval`→`toolApproval`). Many examples on the web, and some official cookbook pages, are still v5/v6 shaped.
- **Images through the Gateway**: `generateImage({ model: 'creator/model', prompt, aspectRatio | size, n })` for image-only models; `generateText` and read `result.files` for Gemini-style multimodal LLMs. Reference images go in `prompt: { text, images: [...] }`. Support for size vs aspect ratio vs reference images varies by model and unsupported settings come back as `warnings`, not errors.
- **48 image-capable models** are on the Gateway today (43 `type: image` + 5 language models that output images). The full list with pricing is below. Shortlist for spike #2 at the end of that section.
- **Pause for user input**: use a tool with **no `execute`** (client fills it with `addToolOutput`) to ask a question, and `toolApproval: { tool: 'user-approval' }` + `addToolApprovalResponse` to approve/deny an action. `sendAutomaticallyWhen` resumes the loop.
- **AI Elements was deprecated at the end of November 2026** and moved into shadcn/ui as copy-in patterns. The shadcn version has no `Image` or `Artifact` component (use `<img>` / Card). Existing installs keep working.

## 1. Packages and versions (npm, 2026-12-04)

| Package | latest | Notes |
|---|---|---|
| `ai` | 7.1.1 | dist-tags also keep `ai-v6` (6.0.343) and `ai-v5` (5.0.296) maintained |
| `@ai-sdk/react` | 4.0.196 | peer: React 18 or 19 |
| `@ai-sdk/gateway` | 4.0.163 | bundled behind plain `'creator/model'` strings in `ai` |
| `ai-elements` (CLI) | 1.9.1 | deprecated project, see §6 |
| `next` | 16.5.0 | |
| `react` | 19.3.1 | |
| `tailwindcss` | 4.3.5 | AI Elements needs Tailwind 4 |

## 2. Gateway setup

Source: https://ai-sdk.dev/providers/ai-sdk-providers/ai-gateway

- Pass a plain string model id (`'openai/gpt-image-2'`) to any AI SDK function; the Gateway provider is the default.
- Auth: `AI_GATEWAY_API_KEY` in `.env.local`, or **OIDC**, which is automatic on Vercel deployments and available locally via `vercel env pull` / `vercel dev` (pulled tokens expire after 12 hours). An explicit `apiKey` wins over both.
- Base URLs: AI SDK provider `https://ai-gateway.vercel.sh/v4/ai`; OpenAI-compatible `https://ai-gateway.vercel.sh/v1`.
- Live model catalog (no auth): `GET https://ai-gateway.vercel.sh/v1/models` and per model `GET /v1/models/{creator}/{model}/endpoints` (uptime, latency, provider routing). Not documented on the pages I read, but it is what https://vercel.com/ai-gateway/models?type=image is built from. The model table below was generated from it.

## 3. Generating images

### 3.1 Image-only models: `generateImage`

Sources: https://ai-sdk.dev/docs/ai-sdk-core/image-generation, https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-image, https://vercel.com/docs/ai-gateway/modalities/image-generation/ai-sdk

```ts
import { generateImage } from 'ai';

const { image, images, warnings, providerMetadata } = await generateImage({
  model: 'bfl/flux-2-pro',
  prompt: 'A phone case on a marble table, soft morning light',
  aspectRatio: '9:16',          // or size: '1024x1536'
  n: 1,
  seed: 42,                     // if the model supports it
  abortSignal: AbortSignal.timeout(60_000),
  maxRetries: 2,                // default 2
});
// image.base64, image.uint8Array (and mediaType on GeneratedFile)
```

- The function is `generateImage` (no `experimental_` prefix in v7 docs; older AI Elements samples still import `experimental_generateImage`).
- Returns `image`, `images`, `warnings`, `usage.imagesGenerated`, `providerMetadata` (keyed by provider, e.g. `providerMetadata.openai.revisedPrompt`), `responses`, `calls`.
- `n` > model limit: the SDK fans out parallel calls. `maxImagesPerCall` overrides batch size.
- Failure: throws `NoImageGeneratedError` (with `cause`, `responses`). Empty responses that are non-retryable (e.g. moderation block) are not retried.
- Some providers return URLs that the SDK downloads; on Node the docs suggest the guarded-fetch transport for DNS protection.

### 3.2 Multimodal LLMs (Gemini image models): `generateText` / `streamText`

Source: https://vercel.com/docs/ai-gateway/modalities/image-generation/ai-sdk

```ts
const result = await generateText({
  model: 'google/gemini-3.1-flash-image',
  prompt: '...',
});
for (const file of result.files) {
  if (file.mediaType?.startsWith('image/')) { /* file.uint8Array */ }
}
```

These models are `type: language` in the catalog and are **not** called with `generateImage`. Aspect ratio goes through Google provider options (`imageConfig.aspectRatio`); I did not find a Gateway page that spells out the exact key for v7, so spike #2 should confirm it.

OpenAI's image tool can also run inside `generateText` via `tools: { image_generation: openai.tools.imageGeneration({...}) }` (needs `@ai-sdk/openai`); results in `result.staticToolResults`.

### 3.3 Size and aspect ratio (9:16)

- `size` is `"{w}x{h}"`, `aspectRatio` is `"{w}:{h}"`. Which one works depends on the model; the other is dropped with a warning.
- From the model table on https://ai-sdk.dev/docs/ai-sdk-core/image-generation:

| Family | 9:16 how | Notes |
|---|---|---|
| OpenAI `gpt-image-2` | **no 9:16**. Sizes 1024x1024, 1536x1024, 1024x1536 (2:3) | must crop/outpaint to 9:16 |
| OpenAI `gpt-image-2.5-*` (and presumably 2.6) | sizes above + "custom" | try `size: '1024x1820'`-ish; verify in spike |
| BFL `flux-2-*`, `flux-kontext-*` | `aspectRatio: '9:16'` | any ratio from 3:7 to 7:3 |
| Google `gemini-3.1-flash-image(-preview)` | `9:16` supported | via provider options (see 3.2) |
| Google `gemini-nano-banana-2.1` | `9:16` supported | also 1:4, 1:8 |
| xAI/SpaceXAI `grok-imagine-image` | `aspectRatio: '9:16'` | **does not support `size`** (Vercel AI-SDK image page) |
| Seedream, MiniMax, MAI, Muse, Recraft on Gateway | not in the table | spike must test |

- Provider options pass through under the provider key, e.g. `providerOptions: { openai: { quality: 'high' } }`, BFL `providerOptions: { blackForestLabs: { outputFormat: 'jpeg', safetyTolerance: 2 } }`. Gateway's own options live under `providerOptions.gateway` (e.g. `experimental_streamingImageDecoding`).

### 3.4 Editing and reference images (image-to-image)

Sources: https://ai-sdk.dev/docs/ai-sdk-core/image-generation, https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-image, https://vercel.com/docs/ai-gateway/modalities/image-generation/openai

- `prompt` can be an object: `{ text, images, mask }`. `images` is an array of base64 string / `Uint8Array` / `ArrayBuffer` / `Buffer`. This is how we pass real product photos (and logo) as references.

```ts
const { image } = await generateImage({
  model: 'openai/gpt-image-2',
  prompt: { text: 'Place this case in a lifestyle scene...', images: [productPng, logoPng] },
  size: '1024x1536',
});
```

(Shape from the reference page; the guide page itself has no full editing example.)
- Capability check: `await model.supportsFileInputs` / `await model.supportsMaskInputs` return `true | false | undefined`; only `true` is a confirmed yes, and **the SDK does not reject inputs on its own**. A model that can't use them may error or silently ignore them, so the spike must eyeball whether the product survived.
- Masks: same size as the source, transparent areas = region to replace. Not all models support masks (`bfl/flux-pro-1.0-fill` is the dedicated inpainting model).
- OpenAI-compatible route: `POST /v1/images/edits` (multipart, or JSON with `"images": [{ "image_url": "https://..." | "data:..." }]`), up to 16 source images, `file_id` not supported, no streaming partial edits. `POST /v1/images/generations` for plain generation (`response_format: "b64_json"`).
- Gemini models take images as normal message file parts in `generateText`.
- Models documented as accepting image inputs on the Vercel page: `openai/gpt-image-2`, `bfl/flux-kontext-pro`, `bfl/flux-pro-1.0-fill`, `google/gemini-3.1-flash-image`, `spacexai/grok-imagine-image`. Many newer models' descriptions claim editing with N references (table below) but no doc page confirms it.
- **Catalog gotcha**: `/v1/models` reports `input: ["text"]` for `openai/gpt-image-2` even though the docs list it as an editing model. Do not use catalog `modalities.input` to decide edit support.

## 4. Gateway image models (live catalog, 2026-12-04)

Generated from `GET https://ai-gateway.vercel.sh/v1/models` (filter: `type == "image"` or tag `image-generation`). Browse: https://vercel.com/ai-gateway/models?type=image.
"Edit / reference" is a regex over each model's catalog description, so it is a claim, not a test. Prices are USD as listed; token-priced models (OpenAI, Microsoft, MiniMax) have no flat per-image price, so the spike should record actual cost per image from usage.

| Model id | Call via | Released | Catalog input modalities | Listed pricing | Edit / reference images (from model description) |
|---|---|---|---|---|---|
| `bfl/flux-2-flex` | generateImage | 2025-11-25 | text | not listed | up to 10 refs (desc.) |
| `bfl/flux-2-klein-4b` | generateImage | 2026-01-15 | text | not listed | editing claimed (desc.) |
| `bfl/flux-2-klein-9b` | generateImage | 2026-01-15 | text | not listed | editing claimed (desc.) |
| `bfl/flux-2-max` | generateImage | 2025-12-16 | text | not listed | editing claimed (desc.) |
| `bfl/flux-2-pro` | generateImage | 2025-11-25 | text | not listed | editing claimed (desc.) |
| `bfl/flux-3-image` | generateImage | 2026-10-05 | text | $0.048/image (768x768: $0.041, 1024x1024: $0.048, 1536x1536: $0.07, 2048x2048: $0.1, 4096x4096: $0.607) | up to 10 refs (desc.) |
| `bfl/flux-3-image-klein` | generateImage | 2026-10-15 | text | $0.009/image (768x768: $0.008, 1024x1024: $0.009, 1536x1536: $0.011, 2048x2048: $0.014, 4096x4096: $0.036) | editing claimed (desc.) |
| `bfl/flux-3.1-image` | generateImage | 2026-12-03 | text | $0.015/image (1024x1024: $0.015, 1536x1536: $0.021, 2048x2048: $0.03, 2560x2560: $0.065, 3584x3584: $0.1015, 4096x4096: $0.14, 1024x1024 fast: $0.0075, 1536x1536 fast: $0.012, 2048x2048 fast: $0.02, 2560x2560 fast: $0.033, 3584x3584 fast: $0.0445, 4096x4096 fast: $0.055) | up to 10 refs (desc.) |
| `bfl/flux-kontext-max` | generateImage | 2025-05-29 | text | $0.08/image | editing claimed (desc.) |
| `bfl/flux-kontext-pro` | generateImage | 2025-05-29 | text | $0.04/image | editing claimed (desc.) |
| `bfl/flux-pro-1.0-fill` | generateImage | 2024-10-01 | text | $0.05/image | editing claimed (desc.) |
| `bfl/flux-pro-1.1` | generateImage | 2024-10-02 | text | $0.04/image |  |
| `bfl/flux-pro-1.1-ultra` | generateImage | 2024-11-01 | text | $0.06/image |  |
| `bytedance/seedream-4.0` | generateImage | 2025-09-09 | text | $0.03/image | editing claimed (desc.) |
| `bytedance/seedream-4.5` | generateImage | 2025-12-03 | text | $0.04/image | editing claimed (desc.) |
| `bytedance/seedream-5.0-lite` | generateImage | 2026-02-13 | text | $0.035/image | editing claimed (desc.) |
| `bytedance/seedream-5.0-pro` | generateImage | 2026-07-11 | text | $0.09/image (≤2.6MP: $0.045) | editing claimed (desc.) |
| `bytedance/seedream-5.5` | generateImage | 2026-11-17 | text,pdf | $0.035/image (≤2.6MP: $0.02, ≤4.6MP: $0.035) | editing claimed (desc.) |
| `google/gemini-2.5-flash-image` | generateText (files) | 2025-08-26 | text,image | tokens: in $0.3/M, out $2.5/M; per image default: $0.039 | editing claimed (desc.) |
| `google/gemini-3-pro-image` | generateText (files) | 2025-09-01 | text,image | tokens: in $2/M, out $12/M; per image 1K: $0.1344, 2K: $0.1344, 4K: $0.24, default: $0.1344 | editing claimed (desc.) |
| `google/gemini-3.1-flash-image` | generateText (files) | 2026-05-28 | text,image | tokens: in $0.5/M, out $3/M; per image 512: $0.045, 1K: $0.067, 2K: $0.101, 4K: $0.151, default: $0.067 |  |
| `google/gemini-3.1-flash-lite-image` | generateText (files) | 2026-06-30 | text,image | tokens: in $0.25/M, out $1.5/M; per image default: $0.034, 1K: $0.034 |  |
| `google/gemini-nano-banana-2.1` | generateText (files) | 2026-10-06 | text,image | tokens: in $1.5/M, out $7.5/M; per image 1K: $0.0336, 2K: $0.0504, 4K: $0.1134, default: $0.0336 |  |
| `meta/muse-image-1.0` | generateImage | 2026-08-26 | text,image | $0.01/image | editing claimed (desc.) |
| `microsoft/mai-image-2.6` | generateImage | 2026-10-13 | text | tokens: in $5/M, out $38/M | editing claimed (desc.) |
| `microsoft/mai-image-2.6-flash` | generateImage | 2026-10-13 | text | tokens: in $1.75/M, out $19/M | editing claimed (desc.) |
| `microsoft/mai-image-2.7` | generateImage | 2026-11-17 | text | tokens: in $5/M, out $34/M | editing claimed (desc.) |
| `microsoft/mai-image-2.7-flash` | generateImage | 2026-11-17 | text | tokens: in $1.75/M, out $10/M | editing claimed (desc.) |
| `minimax/minimax-h3-image` | generateImage | 2026-11-10 | text,image | tokens: in $2.3/M, out $3.8/M | up to 16 refs (desc.) |
| `minimax/minimax-h3-image-highspeed` | generateImage | 2026-11-10 | text,image | tokens: in $2.3/M, out $7.6/M | up to 16 refs (desc.) |
| `openai/gpt-image-2` | generateImage | 2026-04-21 | text | tokens: in $5/M, out $30/M | editing claimed (desc.) |
| `openai/gpt-image-2.5-flare` | generateImage | 2026-09-08 | text | tokens: in $5/M, out $30/M |  |
| `openai/gpt-image-2.5-sunburst` | generateImage | 2026-09-08 | text | tokens: in $5/M, out $30/M | editing claimed (desc.) |
| `openai/gpt-image-2.6-flare` | generateImage | 2026-11-04 | text | tokens: in $5/M, out $30/M | editing claimed (desc.) |
| `openai/gpt-image-2.6-sunburst` | generateImage | 2026-11-04 | text | tokens: in $5/M, out $30/M | editing claimed (desc.) |
| `quiverai/arrow-2` | generateText (files) | 2026-09-16 | text,image | tokens: in $4/M, out $20/M |  |
| `quiverai/arrow-2-telos` | generateText (files) | 2026-09-16 | text,image | tokens: in $6/M, out $30/M |  |
| `recraft/recraft-v2` | generateImage | 2024-03-13 | text | $0.022/image (vector_illustration: $0.044) |  |
| `recraft/recraft-v3` | generateImage | 2024-10-30 | text | $0.04/image (vector_illustration: $0.08) |  |
| `recraft/recraft-v4` | generateImage | 2026-02-17 | text | $0.04/image (vector_illustration: $0.08) |  |
| `recraft/recraft-v4-pro` | generateImage | 2026-02-17 | text | $0.25/image (vector_illustration: $0.3) |  |
| `recraft/recraft-v4.1` | generateImage | 2026-05-14 | text | $0.035/image (vector_illustration: $0.08) |  |
| `recraft/recraft-v4.1-flash` | generateImage | 2026-09-23 | text | $0.007/image |  |
| `recraft/recraft-v4.1-flash-v2` | generateImage | 2026-11-26 | text | $0.007/image |  |
| `recraft/recraft-v4.1-pro` | generateImage | 2026-05-14 | text | $0.21/image (vector_illustration: $0.3) |  |
| `recraft/recraft-v4.1-utility` | generateImage | 2026-05-14 | text | $0.035/image (vector_illustration: $0.08) |  |
| `recraft/recraft-v4.1-utility-pro` | generateImage | 2026-05-14 | text | $0.21/image (vector_illustration: $0.3) |  |
| `topaz/wonder-3.5` | generateImage | 2026-10-06 | text | not listed |  |
| `spacexai/grok-imagine-image` | generateImage | 2026-01-28 | text | $0.02/image |  |
| `spacexai/grok-imagine-image-2.0` | generateImage | 2026-08-07 | text | $0.06/image ( low: $0.04, 2048x2048: $0.08, 2048x2048 low: $0.06) |  |

Notes on the list:
- `quiverai/arrow-*` output SVG, `topaz/wonder-3.5` is an upscaler (could be a post-step to sharpen a final ad), `bfl/flux-pro-1.0-fill` is mask inpainting. Recraft rows make no reference-image claim.
- Model id drift: the AI SDK docs table uses `gemini-3.1-flash-image-preview`; the Gateway id is `google/gemini-3.1-flash-image`. Always take ids from the catalog.
- New models land weekly (`bfl/flux-3.1-image` was released 2026-12-03). Re-pull the catalog when the spike starts.

### Shortlist for spike #2

Criteria: accepts reference images (we must keep the real product), can produce portrait 9:16 (natively or by crop), and is said to render text.

| Tier | Models | Why |
|---|---|---|
| Must test | `openai/gpt-image-2.6-sunburst`, `openai/gpt-image-2`, `google/gemini-3-pro-image`, `google/gemini-nano-banana-2.1`, `bfl/flux-3.1-image`, `bytedance/seedream-5.5` | flagship editing models from each family, documented or claimed multi-reference editing and text rendering |
| Should test | `openai/gpt-image-2.6-flare`, `google/gemini-3.1-flash-image`, `bfl/flux-2-max`, `bfl/flux-kontext-max`, `bytedance/seedream-5.0-pro`, `minimax/minimax-h3-image` (16 refs), `microsoft/mai-image-2.7`, `meta/muse-image-1.0`, `spacexai/grok-imagine-image-2.0` | cheaper/faster siblings and other families with editing claims |
| Cheap draft tier | `bfl/flux-3-image-klein` ($0.009), `google/gemini-3.1-flash-lite-image` ($0.034), `microsoft/mai-image-2.7-flash` | fast previews / variants if quality holds |
| Skip | Recraft (no ref-image claim; maybe one text-only background test), `bfl/flux-pro-1.1*` (no refs), `quiverai/*` (SVG), `topaz/wonder-3.5` (upscaler) | don't fit "real product photo in, ad out" |

For each model the spike should record: did reference images take (product fidelity), honored 9:16 or what came back, warnings returned, headline legibility, latency, actual cost.

## 5. Agent that pauses for user input and resumes

Sources: https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage, https://ai-sdk.dev/docs/agents/tool-approvals, https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling, https://ai-sdk.dev/docs/agents/loop-control, https://ai-sdk.dev/docs/agents/overview

Two documented mechanisms; we likely need both.

**A. Ask the user a question (collect input)** — a tool with no `execute`:

```ts
// server (route handler)
const result = streamText({
  model: 'anthropic/claude-sonnet-5.5',
  messages: await convertToModelMessages(messages),
  tools: { askUser: tool({ inputSchema: z.object({ question: z.string(), options: z.array(z.string()) }) }) }, // no execute
  stopWhen: isStepCount(10),
});

// client
const { messages, addToolOutput } = useChat({
  transport: new DefaultChatTransport({ api: '/api/chat' }),
  sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
});
// when the user picks: addToolOutput({ tool: 'askUser', toolCallId, output: { answer } })  (do not await)
```

The docs say an approval's `reason` is not a data channel; use this pattern whenever the user has to supply something (pick products, confirm brand kit fields, give feedback).

**B. Approve / deny an action** — tool approval:

```ts
streamText({ ..., toolApproval: { generateAds: 'user-approval' } });
// or dynamic per call: toolApproval: { generateAds: async ({ count }) => count > 4 ? 'user-approval' : undefined }

// client
useChat({ ..., sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses });
// part.state === 'approval-requested' → addToolApprovalResponse({ id: part.approval.id, approved: true })
```

- Statuses: `'not-applicable' | 'approved' | 'denied' | 'user-approval'`. Denial goes back to the model, which can continue without the tool.
- `experimental_toolApprovalSecret` (HMAC-signs approval requests, fail-closed; same secret on every instance). Worth setting so a client cannot forge an approval.
- `ToolLoopAgent` (`new ToolLoopAgent({ model, tools, stopWhen, toolApproval })`) packages the same loop; default stop is `isStepCount(20)`. `result.stoppedBy` tells you why it stopped (`'approval' | 'tool-without-execute' | ...`), which is handy for server-side resumption.
- **Doc conflict**: the cookbook https://ai-sdk.dev/cookbook/next/human-in-the-loop still uses `needsApproval: true`; the v7 tool-approvals page uses `toolApproval`, and the migration guide marks `needsApproval` deprecated. Use `toolApproval`. The AI Elements Confirmation sample uses yet another name (`requireApproval`); ignore it.

**Persistence and resume across reloads** (https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence, https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-resume-streams):
- Store `UIMessage[]` (what the UI renders), convert to `ModelMessage[]` with `convertToModelMessages` before calling the model.
- Save in `onEnd` of `toUIMessageStream({ stream, originalMessages, onEnd })`; generate server ids with `createIdGenerator({ prefix: 'msg', size: 16 })`; validate on load with `validateUIMessages({ messages, tools, dataSchemas })`.
- Call `result.consumeStream()` (not awaited) so the save still runs if the browser disconnects. Otherwise a closed tab can leave a broken chat.
- Docs recommend a key-order-preserving column (`json`/`text`, not `jsonb`) for prompt caching. Relevant to the Supabase schema.
- Resumable streams (`useChat({ resume: true })` + `GET /api/chat/[id]/stream`) need Redis via the `resumable-stream` package. Probably out of scope; a paused HITL step already persists cleanly because the stream has ended.
- Vercel: set `export const maxDuration = ...` on the route; image generation of several ads will exceed the 30 s in the examples. Use Next `after()` for background work after the response.

**Streaming progress for image generation** (https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling):
- Make a tool's `execute` an `async *` generator and `yield { status: 'generating', done: 2, total: 6 }`; the last yield is the final result (preliminary tool results).
- Or `createUIMessageStream({ execute: ({ writer }) => writer.write({ type: 'data-ad-progress', id, data }) })` and `writer.merge(toUIMessageStream({ stream: result.stream, sendStart: false }))`.
- Don't stream image bytes through the chat; upload to Supabase Storage in the tool and return URLs.

## 6. AI Elements

Sources: https://elements.ai-sdk.dev/ (redirect target of https://ai-sdk.dev/elements), https://elements.ai-sdk.dev/docs/setup, https://elements.ai-sdk.dev/components/tool, https://elements.ai-sdk.dev/components/confirmation, https://elements.ai-sdk.dev/components/image, https://ui.shadcn.com/docs/ai-elements

**Status**: the elements.ai-sdk.dev banner says the project is moving to shadcn/ui and is deprecated at the end of November 2026 (already passed). New work is pointed at https://ui.shadcn.com/docs/ai-elements, where patterns are copied in (no package; `npx shadcn@latest add ...` for underlying components). Old installs "keep working". Both routes copy source into the repo, so we own the code either way.

Old install: `npx ai-elements@latest add <component>` (or `npx shadcn@latest add @ai-elements/<component>`), into `@/components/ai-elements/`. Prereqs: React 19, Next 14+ App Router, Tailwind 4, shadcn/ui initialized.

| Need | Old AI Elements | shadcn AI Elements (current) |
|---|---|---|
| Chat thread | Conversation | Chat |
| Messages, markdown | Message, MessageResponse | Message |
| Input with attachments (paste a URL, upload a logo) | Prompt Input + Attachments | Prompt Input + shadcn Attachment |
| Tool call card (research / generate steps) | Tool | Tool |
| Approve/deny | Confirmation | Confirmation |
| Agent thinking / steps | Reasoning, Chain of Thought, Task, Plan, Queue | same names |
| Quick replies (e.g. "make it bolder") | Suggestion | Suggestion |
| Loading text | Shimmer | shimmer util |
| Show generated image | Image (takes `{ base64, uint8Array, mediaType }`) | **none**, plain `<img>` |
| Canvas / side panel for the ad grid | Artifact | **none**, build from Card/Button |

Usage shape (from the old docs; the shadcn versions keep the same parts):

```tsx
<Tool defaultOpen>
  <ToolHeader type={part.type} state={part.state} />
  <ToolContent><ToolInput input={part.input} /><ToolOutput output={...} errorText={part.errorText} /></ToolContent>
</Tool>

<Confirmation approval={part.approval} state={part.state}>
  <ConfirmationRequest>Generate 6 ads?</ConfirmationRequest>
  <ConfirmationActions>
    <ConfirmationAction onClick={() => addToolApprovalResponse({ id: part.approval!.id, approved: true })}>Approve</ConfirmationAction>
  </ConfirmationActions>
</Confirmation>
```

Tool state badges map to the HITL states: `approval-requested` → "Awaiting Approval", `output-denied` → "Denied", etc.

The Image component is trivial and expects base64 from the server; since we will store images in Supabase Storage and render by URL, `<img>`/`next/image` is what we want anyway.

## 7. Version gotchas

1. **v7 renames** (https://ai-sdk.dev/docs/migration-guides/migration-guide-7-0; codemod `npx @ai-sdk/codemod v7`): `onFinish`→`onEnd`, `onStepFinish`→`onStepEnd`, `experimental_prepareStep`→`prepareStep`, `fullStream`→`stream`, `stepCountIs`→`isStepCount`, `system`→`instructions`, `needsApproval`→`toolApproval`, `isToolOrDynamicToolUIPart`→`isToolUIPart`. Old names mostly still work as deprecated aliases.
2. **ESM only, Node 22+.** Vercel's Node runtime version must be 22+.
3. `streamText` result methods (e.g. `result.toUIMessageStreamResponse()`) are deprecated in favour of `createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) })`. Most docs/examples (including AI Elements) still use the method; it works but warns.
4. System messages inside `messages` are rejected by default (use `instructions`, or `allowSystemInMessages: true`).
5. `usage` now sums all steps; `step.response.messages` no longer accumulates (use `result.responseMessages`).
6. Request/response bodies are no longer kept on results by default. Telemetry moved to `@ai-sdk/otel`.
7. Doc drift: cookbook HITL page (`needsApproval`), AI Elements samples (`experimental_generateImage`, `requireApproval`, `parameters` + `inputSchema`), tool-usage page still says "AI SDK 5.0". Trust the v7 reference pages.
8. Image settings a model doesn't support are **silently dropped into `warnings`**. Log warnings in every image call during the spike and in the app.
9. Server/client split: `generateImage`, `streamText`, Gateway key and approval secret stay in route handlers / server actions; `useChat` and all AI Elements are client components (`"use client"`).

## Open questions for later issues

- Exact v7 provider-option key for Gemini aspect ratio through the Gateway (spike #2).
- Which models honour `prompt.images` vs ignore them (spike #2, by looking at output).
- Whether we adopt shadcn AI Elements (current) or the deprecated `ai-elements` CLI. Recommendation: shadcn patterns, since the old project is end-of-life; this is an eng decision to log in `docs/decisions.md`.
