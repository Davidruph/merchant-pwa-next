import type {AnchorHTMLAttributes,MouseEvent} from 'react';
import {useRouter} from './navigation';
export default function Link({href,replace,prefetch: _prefetch,...props}:AnchorHTMLAttributes<HTMLAnchorElement>&{href:string;replace?:boolean;prefetch?:boolean}){
 void _prefetch;const router=useRouter();return <a {...props} href={href} onClick={(event:MouseEvent<HTMLAnchorElement>)=>{props.onClick?.(event);if(event.defaultPrevented||event.ctrlKey||event.metaKey||props.target==='_blank')return;event.preventDefault();router[replace?'replace':'push'](href);}}/>;
}
