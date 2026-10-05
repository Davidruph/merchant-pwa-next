"use client";
import OrderPayment from "@/components/payments/OrderPayment";
import AuditList from "./AuditList";
import Link from "./WorkspaceLink";
import { useState } from "react";
import type { MerchantData } from "@/lib/domain/types";
import { EmptyState, Message } from "@/components/ui/feedback";
import { Card, Btn, fmt, timeAgo } from "./ui";
import { DataForm, ExpenseForm } from "./forms";
import { merchantUrl, Search } from "./lists";
import type { mutate } from "@/lib/actions";
export type RunMutation = (
  kind: Parameters<typeof mutate>[0],
  input: unknown,
  next?: string
) => void;
export function ExpensesScreen({ data }: { data: MerchantData }) {
  return (
    <div className="space-y-5">
      <Search data={data} placeholder="Search expenses" />
      {data.expenses.length ? (
        <div className="space-y-2">
          {data.expenses.map((e) => (
            <Card key={e.id}>
              <div className="flex justify-between gap-3">
                <p className="font-semibold">{e.description}</p>
                <p className="tabular font-bold">{fmt(e.amount_kobo)}</p>
              </div>
              <p className="text-xs text-ink-secondary mt-2">
                {e.category} · {e.spent_on}
              </p>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title={data.query ? "No matching expenses" : "No expenses yet"}
          description="Record your business spending using the form below."
        />
      )}
      <Card>
        <h2 className="font-semibold mb-4">Add an expense</h2>
        <ExpenseForm />
      </Card>
    </div>
  );
}
export function PaymentsScreen({ data }: { data: MerchantData }) {
  return (
    <div className="space-y-4">
      <Message>
        Recorded cash and direct transfers count toward revenue. Online test payments are excluded.
      </Message>
      {data.payments.length ? (
        data.payments.map((p) => (
          <Link
            className="block"
            key={p.id}
            href={merchantUrl("order-request-payment", { id: p.order_id })}
          >
            <Card>
              <div className="flex justify-between">
                <p className="font-semibold">{fmt(p.amount_kobo)}</p>
                <p className="text-sm capitalize">{p.status}</p>
              </div>
              <p className="text-xs text-ink-secondary mt-2">
                {p.provider==='cash'?'Cash':p.provider==='bank_transfer'?'Direct bank transfer':p.provider==='paystack'?'Online payment':p.provider==='paystack_test'?'Online test payment':'Historical test record'} · {timeAgo(p.created_at)}
              </p>
            </Card>
          </Link>
        ))
      ) : (
        <EmptyState
          title="No payment activity"
          description="Open an order to create its first payment request."
          href={merchantUrl("orders")}
          action="View orders"
        />
      )}
    </div>
  );
}
export function PaymentScreen({data}:{data:MerchantData}) {
 const order=data.order!;
 return <div className="space-y-4"><Card><p className="font-semibold">{order.number} · {fmt(order.total)}</p><p className="text-sm text-ink-secondary">{order.customer.name}</p></Card><OrderPayment key={order.id} initialIntent={data.paymentIntent} canConfirm={data.role==='owner'||data.role==='admin'} order={order} mode={data.paymentMode??'unconfigured'}/></div>;
}
export function TeamScreen({
  data,
  run
}: {
  data: MerchantData;
  run: RunMutation;
}) {
  const [copyMessage, setCopyMessage] = useState("");
  async function copyInviteInstructions() {
    try {
      await navigator.clipboard.writeText(
        `You’re invited to ${data.business.name} on Kanti. Sign in with your invited email address at ${window.location.origin}/login, then choose Accept invitation & join. You don’t need to create a business.`
      );
      setCopyMessage(
        "Invitation instructions copied. Send them to your teammate."
      );
    } catch {
      setCopyMessage(
        "Couldn’t copy. Share this app’s login URL and ask your teammate to use their invited email."
      );
    }
  }

  return (
    <div className="space-y-5">
      <Card><h2 className="font-semibold mb-3">Your team profile</h2><DataForm kind="memberName" label="Save your name" fields={[{name:"name",label:"Your name",value:data.members.find(member=>member.user_id===data.userId)?.name??""}]}/></Card>
      <div className="space-y-2">
        {data.members.map((m) => (
          <Card key={m.user_id}>
            <p className="font-semibold">
              {m.name || (m.user_id === data.userId ? data.email : `Member ${m.user_id.slice(0,8)}`)}
            </p>
            <p className="text-sm text-ink-secondary capitalize">{m.role}</p><details className="text-xs text-ink-secondary mt-2"><summary>Member details</summary><p className="break-all mt-2">Member ID: {m.user_id}</p><p>{m.role === "staff" ? "Daily orders, customers, expenses and receipts." : "Daily operations, order editing and business management."}</p></details>
            {data.role === "owner" && m.role !== "owner" && (
              <Btn
                small
                variant="danger"
                onClick={() => {
                  if (window.confirm("Remove this member’s access?"))
                    run("removeMember", { id: m.user_id });
                }}
              >
                Remove member
              </Btn>
            )}
          </Card>
        ))}
      </div>
      {data.role !== "staff" && (
        <>
          <Card>
            <h2 className="font-semibold mb-4">Invite a teammate</h2>
            <DataForm
              kind="invitation"
              label="Create invitation"
              successMessage="Invitation created. Copy the instructions below and share them with your teammate."
              fields={[
                { name: "name", label: "Teammate name" },
                { name: "email", label: "Email address", type: "email" },
                {
                  name: "role",
                  label: "Role",
                  value: "staff",
                  options: [
                    { value: "staff", label: "Staff — daily operations" },
                    { value: "rider", label: "Rider — assigned deliveries only" },
                    {
                      value: "admin",
                      label: "Admin — operations and business settings"
                    }
                  ]
                }
              ]}
            />
            <p className="text-xs text-ink-secondary mt-3">
              Your teammate signs in with this exact email, accepts the
              invitation, and goes straight to your business dashboard. They
              skip business setup. Existing merchants accept from More.
              Invitations expire after 7 days; no email is sent automatically.
            </p>
            <div className="mt-3">
              <Btn
                small
                variant="secondary"
                onClick={() => void copyInviteInstructions()}
              >
                Copy invitation instructions
              </Btn>
              {copyMessage && (
                <p role="status" className="text-sm text-primary mt-2">
                  {copyMessage}
                </p>
              )}
            </div>
          </Card>
          <h2 className="font-semibold">Recent invitations</h2>
          {data.invitations.length ? (
            data.invitations.map((i) => (
              <Card key={i.id}>
                <p className="font-semibold">{i.name || i.email}</p><p className="text-sm break-all">{i.email}</p>
                <p className="text-xs text-ink-secondary my-2">
                  {i.role} · Expires{" "}
                  {new Date(i.expires_at).toLocaleDateString()}
                </p>
                <Btn
                  small
                  variant="ghost"
                  onClick={() => run("revokeInvitation", { id: i.id })}
                >
                  Revoke invitation
                </Btn>
              </Card>
            ))
          ) : (
            <p className="text-sm text-ink-secondary">
              No pending invitations.
            </p>
          )}
        </>
      )}
    </div>
  );
}
export function ActivityScreen({data}:{data:MerchantData}) { return <div className="space-y-4">{data.notifications.length>0&&<Card><h2 className="font-semibold mb-3">Notifications</h2><ul className="space-y-3">{data.notifications.map(n=><li key={n.id}><p>{n.message}</p><p className="text-xs text-ink-secondary">{timeAgo(n.created_at)}</p></li>)}</ul></Card>}<AuditList events={data.audit}/></div>; }
