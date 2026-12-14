// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.
//
// The site's to write and extend: the starter ships it empty.

/** Every string the site's code uses, in the primary language. */
const primary = {
  questions: 'Frequently asked questions',
  skip: 'Skip to content', signIn: 'Sign in', menu: 'Menu', credit: 'Built with ShipSite',
  draft: 'Paste your English draft', placeholder: 'Paste the draft you want to review…', choose: 'Choose TXT',
  start: 'Review my draft', missing: 'Add English text or choose a TXT file.', working: 'Reviewing your draft…', clear: 'Clear draft',
  words: 'words', short: 'Short passages provide limited context. You can still continue.',
  local: 'Independent precheck. Not affiliated with Turnitin. Findings are not proof of misconduct.',
  downloadStage: 'Downloading verified model', prepareStage: 'Preparing the model on your device',
  passageStage: 'Reviewing passages', organizeStage: 'Organizing findings', complete: 'Review complete',
  loading: 'The first review downloads about 485 MB. Keep this tab open; later reviews reuse the model.',
  error: 'The review could not finish. Check your connection and available memory, then try again.',
  txtError: 'Choose a plain-text TXT file. PDF, DOCX and RTF import are not supported in this release.',
  coverage: 'Coverage', confidence: 'Model confidence', summary: 'Word-weighted mean of passage AI-class scores; not the percentage of AI-written text.',
  limitation: 'This model can misread human and generated writing. Check drafts, sources and writing records with a person; no score proves authorship or cheating.',
  copy: 'Copy findings', copied: 'Findings copied', passage: 'Passage', locate: 'Locate in draft',
  higher: 'Higher AI-class signal', mixed: 'Uncertain signal', lower: 'Lower AI-class signal',
  advanced: 'Compare, batch and review records', compare: 'Compare drafts', batch: 'Review a batch', record: 'Save review record',
  upgrade: 'Workflow features require a paid plan. Free review and copying remain available.',
  returnTool: 'Review my draft', findings: 'Passage findings', source: 'Original character range',
  email: 'Your email', message: 'How can we help?', send: 'Send message', sending: 'Sending…', sent: 'Your message was stored. We will reply by email.', contactError: 'We could not store your message. Please try again.', contents: 'On this page',
  monthly: 'Monthly', annual: 'Annual', recommended: 'Recommended', perMonth: '/month', billedYearly: 'billed yearly', billedMonthly: 'billed monthly', save: 'Save', choosePlus: 'Choose Plus', choosePro: 'Choose Pro', freeStart: 'Review a draft free', pendingPayment: 'Confirmation pending', refreshPayment: 'Check payment status',
  cancel: 'Stop review', stopped: 'Review stopped. Your draft is still here.' , examples: 'Try a sample draft'

} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
