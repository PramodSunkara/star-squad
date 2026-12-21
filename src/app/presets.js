// Ready-made picture tasks for one-tap adding. School-day ones repeat Monday to Friday.
const SCHOOL_DAYS = [1, 2, 3, 4, 5];

export const PRESETS = [
  { preset: 'brush', name: 'Brush teeth', icon: 'brush', routine: 'morning', repeat: 'daily', minutes: 2 },
  { preset: 'dress', name: 'Get dressed', icon: 'dress', routine: 'morning', repeat: 'daily' },
  { preset: 'breakfast', name: 'Breakfast', icon: 'breakfast', routine: 'morning', repeat: 'daily' },
  { preset: 'bag', name: 'Pack bag', icon: 'bag', routine: 'morning', repeat: 'days', days: SCHOOL_DAYS },
  { preset: 'homework', name: 'Homework', icon: 'homework', routine: 'afterschool', repeat: 'days', days: SCHOOL_DAYS, minutes: 30 },
  { preset: 'read', name: 'Read', icon: 'read', routine: 'afterschool', repeat: 'daily', minutes: 20 },
  { preset: 'tidy', name: 'Tidy room', icon: 'tidy', routine: 'bedtime', repeat: 'daily' },
  { preset: 'bath', name: 'Bath', icon: 'bath', routine: 'bedtime', repeat: 'daily' },
  { preset: 'bed', name: 'Lights out', icon: 'bed', routine: 'bedtime', repeat: 'daily' },
];

// Pictures a made-up task can use.
export const PICTURES = ['other', 'brush', 'dress', 'breakfast', 'bag', 'homework', 'read', 'tidy', 'bath', 'bed'];
