import { expect } from '@playwright/test';

const MAILPIT_BASE = 'http://localhost:8025';

export interface MailpitMessageSummary {
  ID: string;
  MessageID: string;
  Subject: string;
  Snippet: string;
  To: { Address: string; Name: string }[];
  From: { Address: string; Name: string };
  Created: string;
}

export interface MailpitMessageDetail extends MailpitMessageSummary {
  Text: string;
  HTML: string;
}

/**
 * Polls Mailpit API until a message matching recipient email (and optional subject substring) arrives.
 */
export async function waitForEmail(options: {
  to: string;
  subjectIncludes?: string;
  timeoutMs?: number;
}): Promise<MailpitMessageDetail> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const deadline = Date.now() + timeoutMs;
  const targetEmail = options.to.toLowerCase();

  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_BASE}/api/v1/messages?limit=50`);
    if (res.ok) {
      const data = (await res.json()) as { messages?: MailpitMessageSummary[] };
      const match = (data.messages ?? []).find((msg) => {
        const toMatches = (msg.To ?? []).some(
          (recipient) => recipient.Address.toLowerCase() === targetEmail,
        );
        const subjectMatches = options.subjectIncludes
          ? msg.Subject.toLowerCase().includes(options.subjectIncludes.toLowerCase())
          : true;
        return toMatches && subjectMatches;
      });

      if (match) {
        const detailRes = await fetch(`${MAILPIT_BASE}/api/v1/message/${match.ID}`);
        expect(detailRes.ok).toBeTruthy();
        return (await detailRes.json()) as MailpitMessageDetail;
      }
    }
    await new Promise((r) => setTimeout(r, 300));
  }

  throw new Error(
    `Timed out waiting for email to "${options.to}"${
      options.subjectIncludes ? ` with subject containing "${options.subjectIncludes}"` : ''
    }`,
  );
}
