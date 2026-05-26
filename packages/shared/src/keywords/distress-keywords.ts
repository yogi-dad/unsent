export const DISTRESS_KEYWORDS = {
  HIGH: [
    'kill myself',
    'end it all',
    'want to die',
    'suicide',
    "can't go on",
    'no reason to live',
    'take my life',
  ],
  MEDIUM: [
    'hurt myself',
    'self harm',
    'cutting',
    'worthless',
    'hopeless',
    'give up',
    'disappear forever',
  ],
  LOW: ['not okay', 'breaking down', "can't cope", 'falling apart'],
} as const;

export const SAFETY_RESOURCE = {
  name: 'iCall',
  contact: '9152987821',
  message: 'If you need to talk to someone right now, a real human is available.',
} as const;
