'use client';
import {useEffect,useRef,type ReactNode} from 'react';
export default function LandingMotion({children}:{children:ReactNode}){
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!root.current||!('IntersectionObserver' in window))return;
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const animations=new Set<Animation>();
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    observer.unobserve(entry.target);
    if(preference.matches||!('animate' in entry.target))return;
    const animation=entry.target.animate([{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'translateY(0)'}],{duration:650,easing:'cubic-bezier(.2,.7,.2,1)',fill:'none'});
    animations.add(animation);animation.onfinish=()=>animations.delete(animation);
   });
  },{threshold:0.12});
  root.current.querySelectorAll('.section-heading, .origin-card, .feature-card, .workflow-steps li, .device-art, .product-copy, .product-stage, .business-tool, .money-story-copy, .balance-stage, .money-capability, .landing-cta').forEach(element=>observer.observe(element));
  const stopMotion=()=>{if(preference.matches){animations.forEach(animation=>animation.cancel());animations.clear();}};
  preference.addEventListener('change',stopMotion);
  return()=>{observer.disconnect();animations.forEach(animation=>animation.cancel());preference.removeEventListener('change',stopMotion);};
 },[]);
 return <div className="landing" ref={root}>{children}</div>;
}
