import { describe, expect, it } from 'vitest';
import { notificationText } from './notification-text';

const t = ((key: string) => key) as Parameters<typeof notificationText>[2];

describe('notificationText', () => {
  it('shows an alert raised by a worker with its own text', () => {
    expect(
      notificationText({ type: 'deal_stalled', title: 'Stalled deal: 3BHK', body: 'Follow up' }, {}, t)
    ).toEqual({ title: 'Stalled deal: 3BHK', body: 'Follow up' });
  });

  it('localizes an assignment', () => {
    expect(
      notificationText({ type: 'conversation_assigned', title: 'x', body: 'y' }, {}, t).title
    ).toBe('assignedTitle');
  });
});
