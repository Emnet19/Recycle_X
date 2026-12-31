import React from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { PaginatedMeta } from '../types/api';

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'border-[#CFE7DC] bg-[#EAF6F0] text-[#2F6F55]',
  COMPLETED: 'border-[#CFE7DC] bg-[#EAF6F0] text-[#2F6F55]',
  PENDING_APPROVAL: 'border-[#F0DFA8] bg-[#FFF7DA] text-[#806015]',
  PENDING: 'border-[#F0DFA8] bg-[#FFF7DA] text-[#806015]',
  ASSIGNED: 'border-[#D6E7DA] bg-[#EDF6EF] text-[#3A7150]',
  ACCEPTED: 'border-[#DDD9EE] bg-[#F2EFFA] text-brand',
  IN_PROGRESS: 'border-[#DDD9EE] bg-[#F2EFFA] text-brand',
  SUSPENDED: 'border-[#F0D8C2] bg-[#FFF3E8] text-[#8A5A2B]',
  REJECTED: 'border-[#F2D2D5] bg-[#FDECEF] text-[#9A3F4C]',
  CANCELLED: 'border-line bg-canvas text-muted',
  EMERGENCY: 'border-[#F2D2D5] bg-[#FDECEF] text-[#9A3F4C]',
  SCHEDULED: 'border-line bg-canvas text-muted',
};

export const ROLE_LABELS: Record<string, string> = {
  customer: 'Customer',
  kebele_collector: 'Kebele Collector',
  community_collector: 'Community Collector',
  company: 'Company',
  admin: 'Administrator',
};

export function formatRole(role?: string): string {
  if (!role) return 'Unknown';
  return ROLE_LABELS[role] ?? role;
}

export function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls = STATUS_STYLES[value] ?? 'border-line bg-canvas text-muted';
  return (
    <span className={`rx-badge ${cls}`} title={value.replace(/_/g, ' ')}>
      {value.replace(/_/g, ' ')}
    </span>
  );
};

export const LoadingPanel: React.FC<{ label?: string }> = ({
  label = 'Loading data...',
}) => (
  <div className="rx-empty flex items-center justify-center gap-3">
    <Loader2 className="h-5 w-5 animate-spin text-brand" />
    <span className="text-[15px] text-muted">{label}</span>
  </div>
);

export const ErrorPanel: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-[#F2D2D5] bg-[#FDECEF] px-4 py-3 text-[15px] text-[#8E3D49]"
  >
    <div className="flex items-center gap-2.5">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md border border-[#E8B9C0] bg-white px-3 py-1.5 text-[14px] font-semibold"
      >
        Retry
      </button>
    )}
  </div>
);

export const EmptyPanel: React.FC<{ title: string; subtitle: string }> = ({
  title,
  subtitle,
}) => (
  <div className="rx-empty">
    <p className="rx-empty-title">{title}</p>
    <p className="rx-empty-subtitle">{subtitle}</p>
  </div>
);

export const PaginationBar: React.FC<{
  meta: PaginatedMeta;
  onPageChange: (nextPage: number) => void;
}> = ({ meta, onPageChange }) => {
  if (meta.total === 0) return null;
  const totalPages = Math.max(1, meta.totalPages || Math.ceil(meta.total / meta.limit));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-4 py-3 text-[14px] text-muted">
      <span>
        Page <strong className="text-ink">{meta.page}</strong> of{' '}
        <strong className="text-ink">{totalPages}</strong> ({meta.total} total)
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          className="rx-button-sm"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>
        <button
          type="button"
          disabled={meta.page >= totalPages}
          onClick={() => onPageChange(meta.page + 1)}
          className="rx-button-sm"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, subtitle, maxWidthClass = 'max-w-lg', onClose, children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24222B]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`rx-card max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto shadow-xl`}>
        <div className="flex items-start justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[20px] font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[14px] text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};
