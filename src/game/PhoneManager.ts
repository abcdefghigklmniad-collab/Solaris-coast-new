import { CallDialogue, GENERATED_ASSETS, PhoneContact, PhoneMessage } from './types';

export const PHONE_CONTACTS: PhoneContact[] = [
  {
    id: 'harper',
    name: 'Harper Vale',
    role: 'Co-lead · Navigation',
    portrait: GENERATED_ASSETS.harperPortrait,
    lastLine: 'Meet me near Solstice Motors when you are set.',
  },
  {
    id: 'sam',
    name: 'Sam Mercer',
    role: 'Co-lead · Driver',
    portrait: GENERATED_ASSETS.samPortrait,
    lastLine: 'Coast GT is fuelled and parked by the Marina.',
  },
  {
    id: 'maren',
    name: 'Maren',
    role: 'Coastal Atelier',
    lastLine: 'New linen and ridge trail outfits in stock.',
  },
  {
    id: 'diego',
    name: 'Diego',
    role: 'Solstice Motors',
    lastLine: 'The Dune Runner buggy is ready for Hole in the Wall.',
  },
  {
    id: 'reyes',
    name: 'Captain Reyes',
    role: 'Arch Ferry Landing',
    lastLine: 'Hourly crossings straight to the island pier.',
  },
];

export const INITIAL_MESSAGES: PhoneMessage[] = [
  {
    id: 'msg1',
    from: 'Harper Vale',
    text: 'Morning! Ocean looks unreal today. Meet me at Solstice Motors to start the Tidewater Signal run.',
    time: '09:12',
    unread: true,
  },
  {
    id: 'msg2',
    from: 'Captain Reyes',
    text: 'If you want to skip the bridge drive, my ferry lands straight on Hole in the Wall pier.',
    time: '08:40',
    unread: true,
  },
  {
    id: 'msg3',
    from: 'Maren',
    text: 'Fresh seasonal jackets just arrived at Maren Coastal Atelier on Marina Ave.',
    time: 'Yesterday',
    unread: false,
  },
];

export class PhoneManager {
  public messages: PhoneMessage[] = [...INITIAL_MESSAGES];
  public contacts: PhoneContact[] = PHONE_CONTACTS;
  public activeCall: CallDialogue | null = null;

  public addMessage(from: string, text: string): void {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.messages.unshift({
      id: `msg_${Date.now()}_${Math.random()}`,
      from,
      text,
      time: `${hh}:${mm}`,
      unread: true,
    });
    if (this.messages.length > 24) this.messages.pop();
  }

  public markAllRead(): void {
    for (const m of this.messages) m.unread = false;
  }

  public getUnreadCount(): number {
    return this.messages.filter((m) => m.unread).length;
  }

  public startCall(contactId: string): CallDialogue {
    const contact = this.contacts.find((c) => c.id === contactId) ?? this.contacts[0];
    const scripts: Record<string, string[]> = {
      harper: [
        'Good timing — clear skies over Solaris Bay right now.',
        'Cross the white arch bridge south if you want to check out Hole in the Wall.',
        'Switch to me anytime from the phone if you want a change of pace.',
      ],
      sam: [
        'Engine is warm and the Coast GT is hugging the asphalt cleanly.',
        'Swing by Solstice Motors whenever you want a rig with heavier off-road grip.',
      ],
      maren: [
        'Drop by the Marina storefront anytime to swap outfits on the fly.',
      ],
      diego: [
        'If you hit the red dirt trails on Hole in the Wall, grab the Dune Runner buggy!',
      ],
      reyes: [
        'Ferry dock is right west of the Arch Bridge. Walk into the blue ring to board.',
      ],
    };
    this.activeCall = {
      active: true,
      caller: contact.name,
      role: contact.role,
      portrait: contact.portrait,
      lines: scripts[contactId] ?? [contact.lastLine],
      lineIndex: 0,
    };
    return this.activeCall;
  }

  public advanceCall(): CallDialogue | null {
    if (!this.activeCall) return null;
    if (this.activeCall.lineIndex + 1 < this.activeCall.lines.length) {
      this.activeCall.lineIndex += 1;
      return { ...this.activeCall };
    }
    this.activeCall = null;
    return null;
  }

  public endCall(): void {
    this.activeCall = null;
  }
}
