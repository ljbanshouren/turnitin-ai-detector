import {renderCopy} from './Copy';
import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {SectionBody} from './ContentParts';
import {uiStringsFor} from '@/lib/ui-strings';
export function TermsPage({config,content}:NativeRouteProps){const t=uiStringsFor(config.language);return <><SiteHeader config={config}/><main id="main" className="container terms-page"><header className="inner-head"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></header><div className="terms-grid"><nav aria-label={t.contents}>{content.sections.map(s=><a href={'#'+s.id} key={s.id}>{s.title}</a>)}</nav><article>{content.sections.map(s=><section id={s.id} key={s.id}><h2>{s.title}</h2><SectionBody section={s}/></section>)}<a href="/">{t.returnTool}</a></article></div></main><SiteFooter config={config}/></>}
