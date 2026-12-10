# Ploy AI Ads Manager: coding agent session transcripts

78 Claude Code sessions, oldest first. Each file in `readable/` is one session rendered to Markdown: user and assistant messages in full, tool calls and results trimmed. The raw JSONL transcripts (390 MB, including subagent transcripts) are too large to commit and are submitted separately as a zip. The project's public Supabase URL, its publishable key and the author's email are redacted.

| # | Session | Started | Branch |
|---|---|---|---|
| 001 | [#1 Project setup and Research](readable/001.md) | 2026-12-04 18:24 | `` |
| 002 | [F1 Scaffold + Supabase + Vercel (#5)](readable/002.md) | 2026-12-04 18:55 | `claude/f1-scaffold-b431a3` |
| 003 | [R1 Ploy research (#6)](readable/003.md) | 2026-12-04 18:55 | `claude/r1-ploy-2311c8` |
| 004 | [R2 Image-ad UX research (#7)](readable/004.md) | 2026-12-04 18:55 | `claude/r2-image-ad-ux-ffc369` |
| 005 | [R3 Brand kit research (#8)](readable/005.md) | 2026-12-04 18:55 | `claude/r3-brand-kits-cfa1d1` |
| 006 | [R4 Vercel AI SDK/Gateway docs (#9)](readable/006.md) | 2026-12-04 18:55 | `claude/r4-vercel-ai-5037c7` |
| 007 | [S1 Extraction spike on Loopy (#1)](readable/007.md) | 2026-12-04 18:55 | `claude/s1-extraction-03eb68` |
| 008 | [#3 Image generation model bake-off](readable/008.md) | 2026-12-04 21:49 | `claude/image-gen-bake-off-de2be4` |
| 009 | [#2 Text model bake-off for brand research](readable/009.md) | 2026-12-04 21:51 | `claude/text-model-bakeoff-daa77b` |
| 010 | [#4 Decision review for initial spec](readable/010.md) | 2026-12-05 12:02 | `claude/github-issue-10-review-d35c6d` |
| 011 | [#5 Initial spec and engineering issues](readable/011.md) | 2026-12-05 12:29 | `claude/github-issue-4-spec-22ef51` |
| 012 | [#6 v1 Build coordinator](readable/012.md) | 2026-12-05 14:16 | `claude/v1-build-coordinator-26539c` |
| 013 | [E1 #28: data model, anon auth, RLS, config](readable/013.md) | 2026-12-05 14:16 | `claude/e1-data-model-28-4d84e0` |
| 014 | [E2 #29: home page, store detection, brand](readable/014.md) | 2026-12-05 15:03 | `claude/e2-home-29-ee5722` |
| 015 | [E3 #30: chat shell and researchStore](readable/015.md) | 2026-12-05 15:11 | `claude/e3-chat-research-30-33a167` |
| 016 | [R5 #43: 9:16 Meta static ad anatomy research](readable/016.md) | 2026-12-05 15:33 | `claude/r5-ad-anatomy-43-2de9a2` |
| 017 | [E4 #31: setup screen (pause 1)](readable/017.md) | 2026-12-05 15:37 | `claude/e4-setup-31-6c8fa9` |
| 018 | [E5 #32: briefs and the brief editor (pause 2)](readable/018.md) | 2026-12-05 18:12 | `claude/upbeat-mclaren-ab1476` |
| 019 | [Side chat](readable/019.md) | 2026-12-05 18:17 | `` |
| 020 | [E6 #33: ad jobs, OCR check, live ads library](readable/020.md) | 2026-12-05 18:55 | `claude/heuristic-hamilton-df0661` |
| 021 | [#48: fix confirm-twice on the setup screen](readable/021.md) | 2026-12-05 18:55 | `claude/infallible-ellis-dc20b8` |
| 022 | [E7 #34: ad drawer, edits, versions, approve](readable/022.md) | 2026-12-06 02:44 | `claude/charming-dubinsky-c57bac` |
| 023 | [E10 #37: New campaign and campaign switcher](readable/023.md) | 2026-12-06 02:44 | `claude/ecstatic-margulis-29d832` |
| 024 | [E8 #35: feedback routing in chat](readable/024.md) | 2026-12-06 03:06 | `claude/sad-mcnulty-f8c5c6` |
| 025 | [E9 #36: standing notes](readable/025.md) | 2026-12-06 03:24 | `claude/intelligent-wilbur-b72bc7` |
| 026 | [#7 Bugs and minor enhancements](readable/026.md) | 2026-12-06 10:49 | `claude/ad-preview-pane-bugs-a40910` |
| 027 | [#8 Ploy-native UI craft and split-pane patterns](readable/027.md) | 2026-12-06 11:05 | `claude/ploy-native-ui-research-e54b90` |
| 028 | [#9 AI engineering audit and spec](readable/028.md) | 2026-12-06 13:13 | `claude/ai-engineering-audit-c43653` |
| 029 | [Investigate chat stream drops during research](readable/029.md) | 2026-12-06 14:24 | `claude/sweet-hopper-fda385` |
| 030 | [#10 Brand kit organization and reuse](readable/030.md) | 2026-12-06 14:25 | `claude/brand-kit-organization-ux-363862` |
| 031 | [Remove sign-in persistence (shared demo workspace)](readable/031.md) | 2026-12-06 19:09 | `claude/remove-signin-8f8ff0` |
| 032 | [Drawing pill removal in ads](readable/032.md) | 2026-12-06 21:37 | `claude/remove-drawing-pill-ads-31e80b` |
| 033 | [#11 Streamlined Brand/Product/Ad flow design and spec](readable/033.md) | 2026-12-06 22:05 | `claude/streamlined-ad-creation-d86164` |
| 034 | [#12 Brand/Product/Ad implementation](readable/034.md) | 2026-12-06 23:31 | `claude/r10-brand-product-ad-3c90d3` |
| 035 | [#13 Brand-Product-Ad flow bugs](readable/035.md) | 2026-12-07 10:52 | `claude/brand-product-ad-flow-bugs-fd4408` |
| 036 | [#190 Remove Cancel wording from agent prompts](readable/036.md) | 2026-12-07 18:10 | `claude/fix-190-cancel-wording-c09fb3` |
| 037 | [#191 Recover stuck briefing runs + chat fallback](readable/037.md) | 2026-12-07 18:10 | `claude/fix-191-stuck-briefing-8a0ea9` |
| 038 | [#192 Agent trajectory and routing eval](readable/038.md) | 2026-12-07 18:10 | `claude/eval-192-agent-trajectory-990eea` |
| 039 | [#193 Status-gated session tools with prepareStep](readable/039.md) | 2026-12-07 18:10 | `claude/fix-193-prepare-step-298ea2` |
| 040 | [#194 ai_calls telemetry for every model call](readable/040.md) | 2026-12-07 18:10 | `claude/feat-194-ai-calls-009053` |
| 041 | [#18 Brand Kit page updates](readable/041.md) | 2026-12-07 18:38 | `claude/brand-kit-page-updates-356e77` |
| 042 | [#14 Create Ad bug](readable/042.md) | 2026-12-07 18:42 | `claude/products-create-ads-flow-d1805b` |
| 043 | [#15 Tab-fill placeholders in agent prompts](readable/043.md) | 2026-12-07 18:43 | `claude/tab-fill-agent-prompts-3c56fc` |
| 044 | [#16 Ad generating state UI](readable/044.md) | 2026-12-07 18:54 | `claude/ad-generating-state-ui-cef4f4` |
| 045 | [#17 Brief generation UX improvements](readable/045.md) | 2026-12-07 18:59 | `claude/brief-generation-ux-8f6d7f` |
| 046 | [#20 Ad briefs and approvals page design](readable/046.md) | 2026-12-07 19:05 | `claude/ad-briefs-approvals-ux-b65bff` |
| 047 | [Build the run view and In progress lists](readable/047.md) | 2026-12-07 19:16 | `claude/nervous-cannon-7be7eb` |
| 048 | [#21  Sign in page redesign](readable/048.md) | 2026-12-07 19:19 | `claude/signin-page-redesign-b59363` |
| 049 | [#22 Agent chat and UI bugs](readable/049.md) | 2026-12-07 19:47 | `claude/agent-chat-ui-bugs-3c5664` |
| 050 | [#23 Model Selection hardening and evals](readable/050.md) | 2026-12-07 20:15 | `claude/ploy-ads-manager-ai-polish-8df506` |
| 051 | [Track 1: scoped agents eval, fixes, chat bake-off](readable/051.md) | 2026-12-07 20:31 | `claude/track1-agents-e816ca` |
| 052 | [Track 2: research eval, hardening, model bake-off](readable/052.md) | 2026-12-07 22:08 | `claude/track2-research-6c937f` |
| 053 | [Track 3: brief eval, maturing, model bake-off](readable/053.md) | 2026-12-08 00:11 | `claude/track3-briefs-24df8a` |
| 054 | [#28 Landing page updates](readable/054.md) | 2026-12-08 01:17 | `claude/landing-page-updates-f1930b` |
| 055 | [Track 4: image eval, placement toggle, bake-off](readable/055.md) | 2026-12-08 02:21 | `claude/track-4-image-eval-03ad29` |
| 056 | [#30 Product selection ad creation bug](readable/056.md) | 2026-12-08 17:26 | `claude/product-selection-ad-flow-452520` |
| 057 | [#32 Image refinements: button zone #232, price check #83](readable/057.md) | 2026-12-08 17:36 | `claude/image-refine-232-83-a3fb6b` |
| 058 | [Prompt caching for research and briefs #234](readable/058.md) | 2026-12-08 17:37 | `claude/prompt-cache-234-f9b5f0` |
| 059 | [Brand and video spacing](readable/059.md) | 2026-12-08 17:38 | `claude/brand-video-spacing-5b3459` |
| 060 | [#29 Approve-carousel ad review flow](readable/060.md) | 2026-12-08 17:43 | `claude/approve-carousel-ad-review-df1cd3` |
| 061 | [#31 Redundancy review](readable/061.md) | 2026-12-08 17:44 | `claude/redundancy-review-d68877` |
| 062 | [Re-test Haiku 5.5 for OCR after #232](readable/062.md) | 2026-12-08 20:17 | `claude/ocr-haiku-retest-2de496` |
| 063 | [OCR negatives: does Haiku catch bad images?](readable/063.md) | 2026-12-09 00:44 | `claude/ocr-negatives-cebfcd` |
| 064 | [Track 5: art direction step + ad labeling](readable/064.md) | 2026-12-09 00:46 | `claude/track-5-art-direction-2f2696` |
| 065 | [#33 Bug triage and fixes](readable/065.md) | 2026-12-09 19:57 | `claude/bug-triage-fixes-bc2326` |
| 066 | [Briefs must match the selected product photo](readable/066.md) | 2026-12-09 20:02 | `claude/brief-photo-fit-127d06` |
| 067 | [After Generate, land on Ads → To review](readable/067.md) | 2026-12-09 20:02 | `claude/generate-redirect-ads-73ff2b` |
| 068 | [Brief card: make the CTA visibly editable inline](readable/068.md) | 2026-12-09 20:05 | `claude/brief-cta-inline-5f7c4e` |
| 069 | [#35 Sign in flow inconsistency](readable/069.md) | 2026-12-09 20:06 | `claude/signin-flow-inconsistency-4c8a39` |
| 070 | [#34 Production-ready ad quality](readable/070.md) | 2026-12-09 20:10 | `claude/production-ready-ads-40985c` |
| 071 | [Spike #264: hybrid ads vs model-drawn ads](readable/071.md) | 2026-12-09 20:24 | `claude/optimistic-wescoff-f0c465` |
| 072 | [Swap product photo on briefs and on ads](readable/072.md) | 2026-12-09 20:25 | `claude/photo-swap-ec3426` |
| 073 | [#35 Ad editing clarity](readable/073.md) | 2026-12-09 20:44 | `claude/ad-editing-clarity-1017ec` |
| 074 | [#37 Brief review text removal](readable/074.md) | 2026-12-09 20:47 | `claude/remove-brief-review-text-b40cdd` |
| 075 | [#36 Disable buttons during progress](readable/075.md) | 2026-12-09 20:49 | `claude/disable-buttons-in-progress-d818c0` |
| 076 | [Fix phantom runs stuck on 'Writing briefs…'](readable/076.md) | 2026-12-09 20:49 | `claude/phantom-runs-cc5f4c` |
| 077 | [#38 Model selection explainer updates](readable/077.md) | 2026-12-10 08:33 | `claude/model-selection-explainer-10ccc8` |
| 078 | [#39 End-to-end testing ad_artifacts and standing_notes](readable/078.md) | 2026-12-10 08:43 | `claude/test-ad-artifacts-standing-notes-000b75` |
