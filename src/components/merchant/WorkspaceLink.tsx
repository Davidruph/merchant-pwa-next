'use client';
import Link from 'next/link';
import type {ComponentProps} from 'react';
import {navigationIntent} from '@/lib/workspace-history';
export default function WorkspaceLink(props:ComponentProps<typeof Link>){
 return <Link {...props} onClick={event=>{props.onClick?.(event);if(!event.defaultPrevented&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0&&props.target!=='_blank')navigationIntent(props.replace?'replace':'push');}}/>;
}
