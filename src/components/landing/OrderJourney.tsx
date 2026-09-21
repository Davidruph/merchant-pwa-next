'use client';
import {useState} from 'react';
const steps=[
 {title:'Order received',text:'Every detail, captured.',detail:'Customer, items and delivery details are together. Your next step is clear.'},
 {title:'Preparing with care',text:'Your team knows what’s next.',detail:'Payment is recorded and the order is being prepared. Your team can follow its progress.'},
 {title:'Out for delivery',text:'Keep things moving.',detail:'The order is on its way. Keep the delivery contact and status with the order.'},
 {title:'Delivered',text:'Another order completed.',detail:'The order is complete. Keep the receipt and customer history ready for next time.'},
];
export default function OrderJourney(){
 const [selected,setSelected]=useState(0);
 return <div className="journey-demo"><p className="journey-hint">Try the order journey <span aria-hidden="true">↓</span></p><ol className="order-timeline interactive-timeline">{steps.map((step,index)=><li key={step.title}><button type="button" aria-pressed={selected===index} onClick={()=>setSelected(index)}><span className="timeline-check" aria-hidden="true">{index<=selected?'✓':index+1}</span><span><strong>{step.title}</strong><span className="journey-step-copy">{step.text}</span></span><span className="journey-arrow" aria-hidden="true">↗</span></button></li>)}</ol><div className="journey-detail" aria-live="polite" aria-atomic="true"><p key={selected}>{steps[selected].detail}</p></div><p className="journey-demo-label">Interactive product example</p></div>;
}
