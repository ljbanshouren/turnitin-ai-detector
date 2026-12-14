import {renderCopy} from './Copy';
import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {SectionBody,Questions} from './ContentParts';
import {uiStringsFor} from '@/lib/ui-strings';
export function AboutPage({config,content}:NativeRouteProps){const t=uiStringsFor(config.language);return <><SiteHeader config={config}/><main id="main" className="container about-page"><header className="inner-head"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></header><div className="about-story">{content.sections.map(s=><section id={s.id} key={s.id}><h2>{s.title}</h2><SectionBody section={s}/></section>)}</div><Questions content={content}/><a className="button" href="/">{t.returnTool}</a></main><SiteFooter config={config}/></>}
