import {Fragment} from 'react';
export function renderCopy(value:string){return value.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g).map((part,i)=>{const link=part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);return link?<a key={i} href={link[2]}>{link[1]}</a>:part.startsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:<Fragment key={i}>{part}</Fragment>})}
