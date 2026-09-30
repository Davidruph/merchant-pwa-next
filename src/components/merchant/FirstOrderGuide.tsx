'use client';

import Link from './WorkspaceLink';
import { merchantUrl } from '@/lib/navigation';
import { Btn, Card } from './ui';

export default function FirstOrderGuide({ role, onNewOrder }: { role: string; onNewOrder: () => void }) {
  const steps = [
    {
      title: 'Set up your business and payment details',
      body: 'Check your business name, phone number and what you sell in Business Settings. For direct transfers, add a receiving bank name, account name and account number. For online checkout, complete online payment setup there too. You can also collect cash.',
      note: role === 'owner' ? 'As the owner, you can manage the receiving account, online payment setup and who pays payment fees.' : 'Ask your business owner to set up the receiving account and online payments. Only owners can manage payment accounts.',
    },
    {
      title: 'Add your customer and their items',
      body: 'Choose Create an order. Select an existing customer or enter their name and phone number. Add each item with a description or photo, quantity and unit price in naira.',
      note: 'Have the customer’s WhatsApp number and agreed prices ready. You can add a new customer while creating the order.',
    },
    {
      title: 'Choose delivery or pickup and save',
      body: 'Choose how the customer will receive the order. For delivery, enter the address and delivery fee. Review the items and total, then select Create Order.',
      note: 'The new order starts as Awaiting Payment. Saving an order does not collect payment or book a rider.',
    },
    {
      title: 'Collect and confirm payment',
      body: 'Open the order and select Request Payment, then Create customer payment link. Copy the link or use Send via WhatsApp. Customers can see the available payment options on their order page.',
      note: 'For cash or direct transfer, an owner or admin must check that the full amount arrived and select Confirm payment received. Online payments are verified by the app; use Check payment status if needed. Test payments do not collect real money.',
    },
    {
      title: 'Prepare the order and complete the handover',
      body: 'Once payment is confirmed, the order moves to Processing. Prepare the items and select Mark Ready. For pickup, select Mark Picked Up after the customer collects. For delivery, select Arrange Delivery, enter your rider’s details, then select Mark Delivered once it arrives.',
      note: 'Arrange the rider yourself. Kanti records the delivery details and status. You can also open Business receipt or create a customer status link from the order.',
    },
  ];

  return <div className="space-y-5">
    <Card className="!bg-primary-soft !border-primary/20">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">Getting started</p>
      <h2 className="mt-2 text-xl font-bold">From your first customer to a completed order</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">Keep your customer’s details, item prices and delivery address handy. Follow these five steps at your own pace; you can return to this guide from Home or More.</p>
    </Card>
    <ol className="space-y-4">
      {steps.map((step, index) => <li key={step.title}>
        <Card>
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">{index + 1}</span>
            <div className="min-w-0 space-y-3">
              <h2 className="font-semibold">{step.title}</h2>
              <p className="text-sm leading-relaxed">{step.body}</p>
              <p className="text-sm leading-relaxed text-ink-secondary">{step.note}</p>
              {index === 0 && role !== 'staff' && <Link className="inline-block text-sm font-semibold text-primary underline" href={merchantUrl('settings-business')}>Open Business Settings</Link>}
            </div>
          </div>
        </Card>
      </li>)}
    </ol>
    <Btn full onClick={onNewOrder}>Create an order</Btn>
    <div className="flex flex-wrap justify-center gap-5 text-sm font-semibold text-primary">
      <Link href={merchantUrl('orders')}>View your orders</Link>
      <Link href="/support">Get help</Link>
    </div>
  </div>;
}
