import {renderCopy} from './Copy';
import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {SectionBody} from './ContentParts';
import {ContactForm} from './ContactForm';
import {uiStringsFor} from '@/lib/ui-strings';
export function ContactPage({config,content}:NativeRouteProps){const t=uiStringsFor(config.language);return <><SiteHeader config={config}/><main id="main" className="container contact-page"><header className="inner-head"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></header><div className="contact-grid"><ContactForm t={t}/><aside>{content.sections.map(s=><section key={s.id} id={s.id}><h2>{s.title}</h2><SectionBody section={s}/></section>)}<a href="/">{t.returnTool}</a></aside></div></main><SiteFooter config={config}/></>}
