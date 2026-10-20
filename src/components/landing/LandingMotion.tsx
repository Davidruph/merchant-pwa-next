'use client';
import {useEffect,useRef,type ReactNode} from 'react';
export default function LandingMotion({children}:{children:ReactNode}){
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const header=root.current?.querySelector<HTMLElement>('.landing-header');
  const scrolled=()=>header?.setAttribute('data-scrolled',String(window.scrollY>8));
  scrolled();window.addEventListener('scroll',scrolled,{passive:true});
  if(!root.current||!('IntersectionObserver' in window))return()=>window.removeEventListener('scroll',scrolled);
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const animations=new Set<Animation>();
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    observer.unobserve(entry.target);
    if(preference.matches||!('animate' in entry.target))return;
    const animation=entry.target.animate([{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}],{duration:600,easing:'cubic-bezier(.2,.7,.2,1)',fill:'none'});
    animations.add(animation);animation.onfinish=()=>animations.delete(animation);
   });
  },{threshold:0.12});
  root.current.querySelectorAll('[data-reveal]').forEach(element=>observer.observe(element));
  // The chapter bar highlights whichever chapter fills the middle of the screen.
  const links=[...root.current.querySelectorAll<HTMLAnchorElement>('.chapter-nav a')];
  const chapters=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    links.forEach(link=>{const current=link.hash==='#'+entry.target.id;if(current){link.setAttribute('aria-current','true');const list=link.closest('ol');if(list)list.scrollLeft=link.offsetLeft-list.offsetLeft-16;}else link.removeAttribute('aria-current');});
   });
  },{rootMargin:'-45% 0px -50% 0px'});
  root.current.querySelectorAll('.chapter').forEach(element=>chapters.observe(element));
  const stopMotion=()=>{if(preference.matches){animations.forEach(animation=>animation.cancel());animations.clear();}};
  preference.addEventListener('change',stopMotion);
  return()=>{observer.disconnect();chapters.disconnect();window.removeEventListener('scroll',scrolled);animations.forEach(animation=>animation.cancel());preference.removeEventListener('change',stopMotion);};
 },[]);
 return <div className="landing" ref={root}>{children}</div>;
}
