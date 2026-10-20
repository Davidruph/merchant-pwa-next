'use client';
import {useState} from 'react';
import {Icon} from '@/components/ui/icons';
const steps=[
 {title:'Order received',text:'Customer and items saved.',detail:'Customer, items and delivery details are together. Your next step is clear.'},
 {title:'Preparing',text:'COD approved. Ready to pack.',detail:'Operations has approved delivery before payment. Ada will pay when her shirts arrive.'},
 {title:'Out for delivery',text:'Handed over for delivery.',detail:'Tunde is taking the shirts to Ada. He can report the outcome from his delivery list.'},
 {title:'Delivered',text:'Received by the customer.',detail:'Ada has her shirts. Tunde reports ₦30,000 cash collected for operations to review. Delivery and payment are separate records.'},
];
export default function OrderJourney(){
 const [selected,setSelected]=useState(0);
 return <div className="journey-demo"><p className="journey-hint">Tap a status to follow the order</p><ol className="interactive-timeline">{steps.map((step,index)=><li key={step.title}><button type="button" aria-pressed={selected===index} onClick={()=>setSelected(index)}><span className={`timeline-check ${index<=selected?'is-done':''}`} aria-hidden="true">{index<=selected?<Icon.Tick/>:index+1}</span><span><strong>{step.title}</strong><span className="journey-step-copy">{step.text}</span></span><span className="journey-arrow" aria-hidden="true"><Icon.Arrow/></span></button></li>)}</ol><div className="journey-detail" aria-live="polite" aria-atomic="true"><p key={selected}>{steps[selected].detail}</p></div><p className="journey-demo-label">Interactive sample. Nothing is saved.</p></div>;
}
