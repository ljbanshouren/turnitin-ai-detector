import {renderCopy} from './Copy';
import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {SectionBody} from './ContentParts';
import {uiStringsFor} from '@/lib/ui-strings';
export function PrivacyPage({config,content}:NativeRouteProps){const t=uiStringsFor(config.language);return <><SiteHeader config={config}/><main id="main" className="container privacy-page"><header className="inner-head"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></header><div className="privacy-flow">{content.sections.map(s=><section id={s.id} key={s.id}><h2>{s.title}</h2><SectionBody section={s}/></section>)}</div><a className="button" href="/">{t.returnTool}</a></main><SiteFooter config={config}/></>}
