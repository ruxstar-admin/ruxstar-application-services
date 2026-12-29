import { useState } from 'react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import type { CourierClaim, DeliveryAct, StaffDeliveryDetail } from '@/types/admin';
import { CLAIM_KIND, CLAIM_NOTE, claimLine, claimTitle } from '../lib/deliveries';
import { Note, ReasonSheet, Section } from './parts';

/** What Ruxstar asked the courier to pay for a lost or damaged parcel. The same as the website's. */
export function CourierClaims({ d, canManage, busy, act }: { d: StaffDeliveryDetail; canManage: boolean; busy: boolean; act: (what: DeliveryAct) => Promise<void> }) {
  const [kind, setKind] = useState<CourierClaim['kind'] | null>(null);
  const [closing, setClosing] = useState<{ id: string; result: 'paid' | 'refused' } | null>(null);
  const [open, setOpen] = useState<'claim' | 'close' | null>(null);
  const [rupees, setRupees] = useState('');
  const [note, setNote] = useState('');
  const claims = d.claims ?? [];
  if (!d.canClaim && claims.length === 0) return null;
  const kinds = (Object.keys(CLAIM_KIND) as CourierClaim['kind'][]).filter((k) => !claims.some((c) => c.kind === k && c.status === 'open'));
  const amount = Math.round(Number(rupees) * 100);
  const paid = closing?.result === 'paid';

  const close = async () => {
    if (!closing) return;
    await act({ do: 'claim-close', claimId: closing.id, result: closing.result, note: note.trim(), ...(paid ? { amount } : {}) });
    setOpen(null);
  };
  const start = (id: string, result: 'paid' | 'refused') => {
    setNote('');
    setRupees('');
    setClosing({ id, result });
    setOpen('close');
  };

  return (
    <>
      <Section>Courier claims</Section>
      <Note>{CLAIM_NOTE}</Note>
      {claims.map((c) => (
        <Note key={c.id}>{`${claimTitle(c)}\n${claimLine(c)}`}</Note>
      ))}
      {canManage
        ? claims
            .filter((c) => c.status === 'open')
            .flatMap((c) => [
              <PrimaryButton key={`${c.id}-paid`} label={`Courier paid: ${CLAIM_KIND[c.kind].toLowerCase()}`} variant="outline" disabled={busy} onPress={() => start(c.id, 'paid')} />,
              <PrimaryButton key={`${c.id}-refused`} label={`Courier refused: ${CLAIM_KIND[c.kind].toLowerCase()}`} variant="outline" disabled={busy} onPress={() => start(c.id, 'refused')} />,
            ])
        : null}
      {canManage && d.canClaim ? kinds.map((k) => <PrimaryButton key={k} label={`Claim: ${CLAIM_KIND[k].toLowerCase()}`} variant="outline" disabled={busy} onPress={() => { setKind(k); setOpen('claim'); }} />) : null}
      <ReasonSheet
        visible={open === 'claim'}
        title={kind ? CLAIM_KIND[kind] : ''}
        prompt="What happened, and what shows it?"
        placeholder="For example: the box was open at the door. The customer’s photos are in their report."
        confirmLabel="Save the claim"
        loading={busy}
        onConfirm={(text) => kind && void act({ do: 'claim', kind, note: text }).then(() => setOpen(null))}
        onCancel={() => setOpen(null)}
      />
      <BottomSheet visible={open === 'close'} onClose={() => setOpen(null)} title={paid ? 'Courier paid' : 'Courier refused'}>
        {paid ? <InputField label="Amount paid (₹)" keyboardType="decimal-pad" value={rupees} onChangeText={(v) => setRupees(v.replace(/[^\d.]/g, ''))} error={rupees && !(amount > 0) ? 'Enter the amount' : undefined} /> : null}
        <InputField label="What did the courier answer?" value={note} onChangeText={setNote} placeholder="For example: their email, and the date." multiline maxLength={300} showCount />
        <PrimaryButton label="Close the claim" loading={busy} disabled={note.trim().length < 5 || (paid && !(amount > 0))} onPress={() => void close()} />
      </BottomSheet>
    </>
  );
}
