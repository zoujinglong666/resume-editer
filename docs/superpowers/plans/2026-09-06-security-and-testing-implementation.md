# Security and Testing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent untrusted resume and AI content from executing in the application, reduce API-key persistence risk, and establish automated regression tests for those boundaries.

**Architecture:** A single pure `richTextSecurity` module owns text escaping, allowed rich-text formatting, and DOM sanitization. Data is cleaned both when it enters the store and immediately before DOM rendering; imported resume data is validated and normalized before state mutation. AI configuration persists only non-secret settings unless the user explicitly opts in to remembering the key.

**Tech Stack:** Vue 3.5, TypeScript 6, Pinia 3, DOMPurify, Vitest, jsdom, Vite 8

## Global Constraints

- Preserve the current Vue, Pinia, Vite, document model, user interface, and export architecture.
- Do not redesign the interface or rewrite export implementations.
- Preserve paragraphs, lists, bold, italic, underline, strike-through, line breaks, blockquotes, and controlled text styles.
- Reject invalid imports before mutating current resume state.
- If sanitization cannot run, fall back to escaped plain text rather than raw HTML.
- Implement every behavior with a failing regression test first.

## File map

- Create `src/utils/richTextSecurity.ts`: the only implementation of escaping, plain-text formatting, and rich-HTML sanitization.
- Create `src/utils/resumeImport.ts`: validate, clone, normalize, and sanitize imported resume data without touching Pinia state.
- Create `src/utils/aiConfigStorage.ts`: serialize AI configuration according to the remember-key policy.
- Create `src/utils/__tests__/richTextSecurity.test.ts`: sanitizer and formatter regression tests.
- Create `src/utils/__tests__/resumeImport.test.ts`: atomic import validation and sanitization tests.
- Create `src/utils/__tests__/aiConfigStorage.test.ts`: secret-persistence tests.
- Modify `src/main.ts`: delegate the global rich-text directive to the shared formatter/sanitizer.
- Modify `src/components/AiPanel.vue`: render AI text through the shared safe formatter.
- Modify `src/components/editor/RenderNode.vue`: sanitize rich text immediately before `v-html`.
- Modify `src/components/modules/DescWithToolbar.vue`: reuse the shared safe formatter.
- Modify `src/stores/resume.ts`: normalize imports before one atomic state update.
- Modify `src/utils/ai.ts`: delegate configuration storage and honor `rememberApiKey`.
- Modify `src/components/SettingsDialog.vue` and `src/components/AiPanel.vue`: expose the remember-key choice near the key input.
- Modify remaining files found by the final HTML-sink audit only when their values can originate from resume, import, paste, or AI data.
- Modify `package.json` and `package-lock.json`: add DOMPurify, Vitest, jsdom, types, and test scripts.

---

### Task 1: Establish the rich-text security contract

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `src/utils/__tests__/richTextSecurity.test.ts`
- Create: `src/utils/richTextSecurity.ts`

**Interfaces:**
- Produces: `escapeHtml(input: unknown): string`
- Produces: `sanitizeRichHtml(input: unknown): string`
- Produces: `formatPlainText(input: unknown, options?: { list?: 'ul' | 'ol'; markdownBold?: boolean }): string`
- Produces: `formatAiText(input: unknown): string`

- [ ] **Step 1: Install the focused test and sanitizer dependencies**

Run:

```bash
npm install dompurify
npm install --save-dev vitest jsdom @types/dompurify
```

Add scripts:

```json
"test": "vitest run",
"test:watch": "vitest"
```

Expected: `package.json` and `package-lock.json` contain the new dependencies and scripts.

- [ ] **Step 2: Write failing sanitizer tests**

```ts
import { describe, expect, it } from 'vitest'
import {
  escapeHtml,
  formatAiText,
  formatPlainText,
  sanitizeRichHtml,
} from '../richTextSecurity'

describe('richTextSecurity', () => {
  it('removes executable tags, handlers, URLs, and unsafe styles', () => {
    const input = '<p onclick="alert(1)" style="color:red;position:fixed;background:url(https://evil.test/x)">Hi</p><img src=x onerror="alert(2)"><script>alert(3)</script><a href="javascript:alert(4)">link</a>'
    const output = sanitizeRichHtml(input)
    expect(output).toContain('<p style="color: red;">Hi</p>')
    expect(output).toContain('link')
    expect(output).not.toMatch(/onclick|onerror|script|javascript:|position|url\(/i)
  })

  it('preserves the supported resume formatting subset', () => {
    const input = '<p><strong>Lead</strong> <em>engineer</em><br><u>Vue</u><s>old</s></p><ul><li>Shipped</li></ul><blockquote>Note</blockquote>'
    expect(sanitizeRichHtml(input)).toBe(input)
  })

  it('escapes plain text before adding controlled formatting', () => {
    expect(formatPlainText('<img src=x onerror=alert(1)> & **safe**')).toBe('&lt;img src=x onerror=alert(1)&gt; &amp; <strong>safe</strong>')
  })

  it('formats AI text without interpreting model supplied HTML', () => {
    expect(formatAiText('<img src=x onerror=alert(1)>\n**结果**')).toBe('&lt;img src=x onerror=alert(1)&gt;<br><strong>结果</strong>')
  })

  it('handles nullish and non-string inputs safely', () => {
    expect(escapeHtml(null)).toBe('')
    expect(sanitizeRichHtml(undefined)).toBe('')
  })
})
```

- [ ] **Step 3: Run the test and verify RED**

Run: `npm test -- src/utils/__tests__/richTextSecurity.test.ts`

Expected: FAIL because `src/utils/richTextSecurity.ts` does not exist.

- [ ] **Step 4: Implement the minimal shared module**

Use DOMPurify with an explicit tag/attribute allowlist. Parse the sanitized fragment once more to remove every style declaration except `color`, `background-color`, `font-weight`, `font-style`, `text-decoration`, and `text-align`, accepting only color literals and enumerated safe values. `formatPlainText` must call `escapeHtml` before recognizing `**bold**`, line breaks, or list markers. `formatAiText` calls `formatPlainText(input, { markdownBold: true })`.

The module must export exactly:

```ts
export function escapeHtml(input: unknown): string
export function sanitizeRichHtml(input: unknown): string
export function formatPlainText(
  input: unknown,
  options?: { list?: 'ul' | 'ol'; markdownBold?: boolean },
): string
export function formatAiText(input: unknown): string
```

- [ ] **Step 5: Run the focused test and verify GREEN**

Run: `npm test -- src/utils/__tests__/richTextSecurity.test.ts`

Expected: 5 tests pass with zero failures.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/utils/richTextSecurity.ts src/utils/__tests__/richTextSecurity.test.ts
git commit -m "test: establish rich text security boundary"
```

---

### Task 2: Apply safe rendering at every untrusted HTML sink

**Files:**
- Modify: `src/main.ts`
- Modify: `src/components/AiPanel.vue`
- Modify: `src/components/editor/RenderNode.vue`
- Modify: `src/components/modules/DescWithToolbar.vue`
- Modify: `src/components/FontTestDialog.vue`
- Modify: `src/components/TemplateCompareDialog.vue`
- Modify: `src/components/ResumePreviewDialog.vue`
- Test: `src/utils/__tests__/richTextSecurity.test.ts`

**Interfaces:**
- Consumes: `sanitizeRichHtml`, `formatPlainText`, and `formatAiText` from Task 1.
- Produces: no new public API; all resume/AI-controlled `v-html` and `innerHTML` values are safe by construction.

- [ ] **Step 1: Add failing integration-oriented formatting cases**

Add tests proving that already-rich input is sanitized rather than returned unchanged, forced list mode escapes each item, and malicious style content is removed.

```ts
it('sanitizes existing rich HTML instead of returning it unchanged', () => {
  expect(formatPlainText('<ul><li onclick="alert(1)">Safe</li></ul>')).toBe('<ul><li>Safe</li></ul>')
})

it('escapes list item text before creating list markup', () => {
  expect(formatPlainText('- <img src=x onerror=alert(1)>\n- safe', { list: 'ul' }))
    .toBe('<ul><li>&lt;img src=x onerror=alert(1)&gt;</li><li>safe</li></ul>')
})
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `npm test -- src/utils/__tests__/richTextSecurity.test.ts`

Expected: at least one new test fails against the Task 1 implementation.

- [ ] **Step 3: Complete formatter behavior and replace local unsafe formatters**

- In `src/main.ts`, remove the local `formatTextForHtml`; import and call `formatPlainText` in both directive hooks.
- In `AiPanel.vue`, replace the local `renderResult` body with `formatAiText(text)`.
- In `RenderNode.vue`, replace `formatDesc` with the shared formatter and sanitize `element.html || element.content` through a computed/helper before binding.
- In `DescWithToolbar.vue`, use `formatAiText` for AI preview.
- For preview/dialog sinks, sanitize HTML at the last boundary while preserving application-owned wrapper markup.

- [ ] **Step 4: Audit remaining HTML sinks**

Run:

```bash
rg -n "v-html|\.innerHTML\s*=" src
```

Expected: every value derived from AI, resume content, paste, import, or persisted state passes through the shared module. Static SVG icon strings may remain unchanged if their source is a fixed in-repo constant.

- [ ] **Step 5: Run focused tests and type checking**

Run:

```bash
npm test -- src/utils/__tests__/richTextSecurity.test.ts
npx vue-tsc -b
```

Expected: all security tests pass and TypeScript exits 0.

- [ ] **Step 6: Commit**

```bash
git add src/main.ts src/components src/utils/richTextSecurity.ts src/utils/__tests__/richTextSecurity.test.ts
git commit -m "fix: sanitize untrusted rich text rendering"
```

---

### Task 3: Make resume import validated, sanitized, and atomic

**Files:**
- Create: `src/utils/resumeImport.ts`
- Create: `src/utils/__tests__/resumeImport.test.ts`
- Modify: `src/stores/resume.ts`
- Modify: import callers in `src/App.vue` if needed to surface validation errors.

**Interfaces:**
- Consumes: `sanitizeRichHtml` from Task 1 and resume types from `src/types/index.ts`.
- Produces: `prepareResumeImport(input: unknown): ResumeData`, throwing `ResumeImportError` before state mutation when invalid.

- [ ] **Step 1: Write failing import tests**

Create minimal valid fixture data using the existing `ResumeData` shape. Test these independent behaviors:

```ts
it('rejects a missing modules array', () => {
  expect(() => prepareResumeImport({ meta: {}, config: {}, avatar: {} })).toThrow(ResumeImportError)
})

it('sanitizes nested rich text without mutating the input', () => {
  const input = validResume({ description: '<img src=x onerror=alert(1)><strong>Safe</strong>' })
  const result = prepareResumeImport(input)
  expect(result.modules[1].items[0].description).toBe('<strong>Safe</strong>')
  expect(input.modules[1].items[0].description).toContain('onerror')
})

it('fills legacy margin and avatar defaults', () => {
  const result = prepareResumeImport(validLegacyResume())
  expect(result.config.marginTop).toBe(12)
  expect(result.avatar.width).toBe(72)
  expect(result.avatar.height).toBe(72)
})
```

- [ ] **Step 2: Run the import test and verify RED**

Run: `npm test -- src/utils/__tests__/resumeImport.test.ts`

Expected: FAIL because `prepareResumeImport` is missing.

- [ ] **Step 3: Implement validation and normalization**

`prepareResumeImport` must deep-clone first, validate `meta`, `config`, `avatar`, `modules`, module IDs/types/items, and item object shapes, recursively sanitize known rich-text keys (`description`, `summary`, `content`, `html`), then apply the existing margin/avatar defaults. Reject data larger than a conservative serialized limit of 5 MiB before parsing nested content.

- [ ] **Step 4: Replace mutating import logic**

In `resume.ts`, call `prepareResumeImport(data)` before assigning any ref. Assign `config`, `avatar`, `modules`, and `lastSaved` only after it returns successfully. Keep CSS-variable application and new-model migration after the atomic assignment.

- [ ] **Step 5: Verify import behavior**

Run:

```bash
npm test -- src/utils/__tests__/resumeImport.test.ts
npx vue-tsc -b
```

Expected: import tests pass and TypeScript exits 0.

- [ ] **Step 6: Commit**

```bash
git add src/utils/resumeImport.ts src/utils/__tests__/resumeImport.test.ts src/stores/resume.ts src/App.vue
git commit -m "fix: validate and sanitize resume imports"
```

---

### Task 4: Stop persisting API keys by default

**Files:**
- Create: `src/utils/aiConfigStorage.ts`
- Create: `src/utils/__tests__/aiConfigStorage.test.ts`
- Modify: `src/utils/ai.ts`
- Modify: `src/components/SettingsDialog.vue`
- Modify: `src/components/AiPanel.vue`

**Interfaces:**
- Produces: `AiConfig.rememberApiKey?: boolean`.
- Produces: `serializeAiConfig(config: AiConfig): string` that excludes `apiKey` unless `rememberApiKey === true`.
- Produces: `parseAiConfig(raw: string | null): AiConfig | null` for backward-compatible reads.

- [ ] **Step 1: Write failing persistence tests**

```ts
it('omits the API key by default', () => {
  const raw = serializeAiConfig(config({ apiKey: 'secret', rememberApiKey: false }))
  expect(raw).not.toContain('secret')
  expect(JSON.parse(raw).apiKey).toBeUndefined()
})

it('persists the API key only after explicit opt in', () => {
  const raw = serializeAiConfig(config({ apiKey: 'secret', rememberApiKey: true }))
  expect(JSON.parse(raw).apiKey).toBe('secret')
})

it('can read a legacy saved configuration', () => {
  expect(parseAiConfig(JSON.stringify(config({ apiKey: 'legacy' })))?.apiKey).toBe('legacy')
})
```

- [ ] **Step 2: Run the persistence test and verify RED**

Run: `npm test -- src/utils/__tests__/aiConfigStorage.test.ts`

Expected: FAIL because the storage helpers do not exist.

- [ ] **Step 3: Implement storage policy and migration**

Extend `AiConfig` with `rememberApiKey?: boolean`. `saveAiConfig` writes through `serializeAiConfig`; when opt-in is false, retain the key only in a module-scoped session variable so the current tab continues working. `loadAiConfig` merges persisted non-secret settings with the session key. Reading legacy storage remains supported; the next save rewrites it under the new policy.

- [ ] **Step 4: Add the explicit setting**

Add one unchecked checkbox/switch adjacent to both existing API-key inputs with label `在此设备记住 API Key` and helper text `仅在你信任的设备上启用；密钥会保存在浏览器本地存储中。` Bind both views to `rememberApiKey` and keep their current save behavior.

- [ ] **Step 5: Verify persistence and UI compilation**

Run:

```bash
npm test -- src/utils/__tests__/aiConfigStorage.test.ts
npx vue-tsc -b
```

Expected: all persistence tests pass and TypeScript exits 0.

- [ ] **Step 6: Commit**

```bash
git add src/utils/ai.ts src/utils/aiConfigStorage.ts src/utils/__tests__/aiConfigStorage.test.ts src/components/SettingsDialog.vue src/components/AiPanel.vue
git commit -m "fix: avoid persisting API keys by default"
```

---

### Task 5: Complete the security audit and release verification

**Files:**
- Modify only sinks identified by the audit that remain reachable from untrusted content.
- Test: relevant files under `src/utils/__tests__/`.

**Interfaces:**
- Consumes all security boundaries produced by Tasks 1–4.
- Produces a verified build with no known raw untrusted HTML sink.

- [ ] **Step 1: Run the sink and storage audits**

```bash
rg -n "v-html|\.innerHTML\s*=|insertAdjacentHTML|document\.write" src
rg -n "localStorage.*api|apiKey.*localStorage|resume-editor-ai-config" src
```

For each match, identify its source. Application-owned fixed markup is acceptable; AI, imported, pasted, resume, or persisted content must use the shared boundary. Add a regression test before changing any remaining unsafe path.

- [ ] **Step 2: Prove the regression tests detect removal of protection**

Temporarily change one sanitizer call in `richTextSecurity.ts` to return the input unchanged, run `npm test`, and confirm at least one security test fails for the expected executable attribute/tag. Restore the implementation and rerun the same command.

Expected: the deliberately broken implementation fails; the restored implementation passes.

- [ ] **Step 3: Run full verification**

```bash
npm test
npx vue-tsc -b
npm run build
git diff --check
```

Expected: zero test failures, TypeScript exit 0, Vite build exit 0, and no whitespace errors.

- [ ] **Step 4: Perform focused browser checks**

Run the application and verify:

1. Ordinary bold text, lists, underline, colors, and pasted text still render in the editor and preview.
2. Importing a JSON fixture containing `<img src=x onerror=...>` removes the payload and retains adjacent text.
3. AI result text containing literal `<tag>` displays as text.
4. Saving with “remember API Key” off removes the key from `localStorage`; enabling it stores the key with the warning visible.
5. PDF preview and HTML export preserve supported rich formatting.

- [ ] **Step 5: Commit audit fixes**

```bash
git add src package.json package-lock.json
git commit -m "test: verify untrusted content boundaries"
```

## Follow-up plan boundary

After this plan is verified, create `docs/superpowers/plans/2026-09-06-structure-and-performance-implementation.md`. It will cover pure Store extraction, mechanical CSS splitting, curated offline icon data, build-size comparison, and visual regression checks. Do not begin those changes until every command in Task 5 passes.
