import type { UserRole } from '@/types';

export type NavIcon =
  | 'dashboard'
  | 'inbox'
  | 'compass'
  | 'users'
  | 'bell'
  | 'user'
  | 'bot'
  | 'chart'
  | 'building'
  | 'shield'
  | 'tags'
  | 'check'
  | 'megaphone';

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  exact?: boolean;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export function navFor(role: UserRole): NavSection[] {
  const shared: NavSection = {
    title: 'Account',
    items: [
      { href: '/notifications', label: 'Notifications', icon: 'bell' },
      { href: '/profile', label: 'Profile', icon: 'user' },
    ],
  };

  if (role === 'admin') {
    return [
      {
        title: 'Administration',
        items: [
          { href: '/admin', label: 'Overview', icon: 'dashboard', exact: true },
          { href: '/admin/users', label: 'Users', icon: 'users' },
          { href: '/admin/approvals', label: 'Management approvals', icon: 'check' },
          { href: '/admin/places', label: 'Places', icon: 'building' },
          { href: '/admin/moderation', label: 'Moderation', icon: 'shield' },
          { href: '/admin/categories', label: 'Categories', icon: 'tags' },
        ],
      },
      { title: 'Platform', items: [{ href: '/community', label: 'Community', icon: 'megaphone' }, { href: '/places', label: 'Explore places', icon: 'compass' }] },
      shared,
    ];
  }

  if (role === 'management') {
    return [
      {
        title: 'Management',
        items: [
          { href: '/manage', label: 'Overview', icon: 'dashboard', exact: true },
          { href: '/manage/complaints', label: 'Complaints', icon: 'inbox' },
          { href: '/manage/performance', label: 'Places & performance', icon: 'chart' },
        ],
      },
      shared,
    ];
  }

  return [
    {
      items: [
        { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
        { href: '/complaints', label: 'My complaints', icon: 'inbox' },
        { href: '/places', label: 'Explore places', icon: 'compass' },
        { href: '/community', label: 'Community', icon: 'megaphone' },
        { href: '/assistant', label: 'AI assistant', icon: 'bot' },
      ],
    },
    shared,
  ];
}
