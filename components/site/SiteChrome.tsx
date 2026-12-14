'use client';
import { usePathname } from 'next/navigation';
import type { SiteConfig } from '@/lib/site-config';
import { uiStringsFor } from '@/lib/ui-strings';
export function SiteHeader({config,currentPath='/',route}:{config:SiteConfig;currentPath?:string;route?:{path:string}}){const t=uiStringsFor(config.language);const current=usePathname();return <><a className="skip-link" href="#main">{t.skip}</a><header><a className="brand" href="/">{config.brandLogo&&<img src={config.brandLogo} alt="" width="30" height="30"/>}<span>{config.brandName}</span></a><nav aria-label={t.menu}>{config.nav.map(link=><a href={link.href} key={link.href} aria-current={current===link.href?'page':undefined}>{link.label}</a>)}</nav></header></>}
export function SiteFooter({config}:{config:SiteConfig}){const t=uiStringsFor(config.language);return <footer><div className="footer-groups">{config.footerGroups?.map(group=><section key={group.title}><h3>{group.title}</h3>{group.links.map(link=><a key={link.href} href={link.href}>{link.label}</a>)}</section>)}</div><p>{config.footerNote}</p><a href="https://shipsite.ai" rel="noopener">{t.credit}</a></footer>}
