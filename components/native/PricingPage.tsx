import {renderCopy} from './Copy';
import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {SectionBody,Questions} from './ContentParts';
import {PricingCards} from './PricingCards';
import {uiStringsFor} from '@/lib/ui-strings';
export function PricingPage({config,content,route}:NativeRouteProps){return <><SiteHeader config={config} route={route}/><main id="main" className="container pricing-page"><header className="inner-head"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p></header><PricingCards t={uiStringsFor(config.language)}/>{content.sections.map(s=><section id={s.id} key={s.id}><h2>{s.title}</h2><SectionBody section={s}/></section>)}<Questions content={content}/></main><SiteFooter config={config}/></>}
