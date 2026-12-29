import type { SessionParticipant } from './types';

export type PayerChange = { participantId: string; paidByParticipantId: string | null };

export type PayerError =
  | 'PARTICIPANT_NOT_FOUND'
  | 'PAYER_IS_SELF'
  | 'PAYER_CHAIN';

export function findPayerError(participants: SessionParticipant[]): PayerError | null {
  const byId = new Map(participants.map((participant) => [participant.id, participant]));
  for (const participant of participants) {
    if (!participant.paidByParticipantId) continue;
    if (participant.paidByParticipantId === participant.id) return 'PAYER_IS_SELF';
    const payer = byId.get(participant.paidByParticipantId);
    if (!payer) return 'PARTICIPANT_NOT_FOUND';
    if (payer.paidByParticipantId) return 'PAYER_CHAIN';
  }
  return null;
}

export function applyPayerChanges(participants: SessionParticipant[], changes: PayerChange[]) {
  const ids = new Set(participants.map((participant) => participant.id));
  if (changes.some((change) => !ids.has(change.participantId))) {
    return { participants, error: 'PARTICIPANT_NOT_FOUND' as PayerError };
  }
  const requested = new Map(changes.map((change) => [change.participantId, change.paidByParticipantId]));
  const next = participants.map((participant) => {
    if (!requested.has(participant.id)) return participant;
    const copy = { ...participant };
    const payer = requested.get(participant.id);
    if (payer) copy.paidByParticipantId = payer;
    else delete copy.paidByParticipantId;
    return copy;
  });
  return { participants: next, error: findPayerError(next) };
}

export function removeParticipant(participants: SessionParticipant[], participantId: string): SessionParticipant[] {
  return participants
    .filter((participant) => participant.id !== participantId)
    .map((participant) => {
      if (participant.paidByParticipantId !== participantId) return participant;
      const copy = { ...participant };
      delete copy.paidByParticipantId;
      return copy;
    });
}
