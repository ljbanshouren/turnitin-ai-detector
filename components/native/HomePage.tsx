import {renderCopy} from './Copy';
import type {NativeRouteProps} from './registry';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {uiStringsFor} from '@/lib/ui-strings';
import {SectionBody} from './ContentParts';
import {DraftWorkspace} from './DraftWorkspace';
export function HomePage({content,config,route}:NativeRouteProps){const t=uiStringsFor(config.language);return <><SiteHeader config={config} route={route}/><main id="main"><div className="home-field"><div className="page-container"><h1>{content.h1}</h1><p className="home-lead">{renderCopy(content.heroText)}</p><DraftWorkspace t={t}/></div></div><div className="page-container home-copy">{content.sections.map(section=><section key={section.id} id={section.id}><h2>{section.title}</h2><SectionBody section={section}/></section>)}{content.faq&&<section><h2>{t.questions}</h2>{content.faq.map(item=><details key={item.question}><summary>{item.question}</summary><p>{renderCopy(item.answer)}</p></details>)}</section>}<a className="secondary" href="#draft-tool">{t.start}</a></div></main><SiteFooter config={config}/></>}
