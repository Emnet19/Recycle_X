import React from 'react';
import { LayoutDashboard, ClipboardList, History, UserCircle } from 'lucide-react';
import { RoleLayout } from '../components/RoleLayout';

const nav = [
  { to: '/kebele', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/kebele/pickups', label: 'Assignments & Area', icon: ClipboardList },
  { to: '/kebele/history', label: 'Collection History', icon: History },
  { to: '/kebele/profile', label: 'Profile', icon: UserCircle },
];

export const KebeleLayout: React.FC = () => (
  <RoleLayout title="Kebele Collector Workspace" subtitle="Kebele Collector" navItems={nav} />
);
