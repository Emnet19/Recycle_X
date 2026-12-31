import React from 'react';
import { LayoutDashboard, Package, UserCircle } from 'lucide-react';
import { RoleLayout } from '../components/RoleLayout';

const nav = [
  { to: '/company', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/company/collections', label: 'Collection Records', icon: Package },
  { to: '/company/profile', label: 'Company Profile', icon: UserCircle },
];

export const CompanyLayout: React.FC = () => (
  <RoleLayout title="Company Workspace" subtitle="Recycling Company" navItems={nav} />
);
