import 'package:flutter/material.dart';
import '../core/constants/app_colors.dart';
import '../features/collection/models/pickup_model.dart';

EdgeInsets responsivePagePadding(BuildContext context, {double maxWidth = 760, double bottom = 28}) {
  final width = MediaQuery.sizeOf(context).width;
  final horizontal = width > maxWidth ? ((width - maxWidth) / 2) + 16 : 16.0;
  return EdgeInsets.fromLTRB(horizontal, 16, horizontal, bottom);
}

/// Keeps content readable on tablets while preserving comfortable phone gutters.
class ResponsiveContent extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final double maxWidth;

  const ResponsiveContent({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.fromLTRB(16, 16, 16, 28),
    this.maxWidth = 760,
  });

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

class BrandMark extends StatelessWidget {
  final double size;
  final bool compact;

  const BrandMark({super.key, this.size = 44, this.compact = false});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: AppColors.primaryTint,
            borderRadius: BorderRadius.circular(size * .28),
          ),
          child: Icon(Icons.recycling_rounded, color: AppColors.primary, size: size * .58),
        ),
        if (!compact) ...[
          const SizedBox(width: 10),
          const Text(
            'RecycleX',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 21,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.4,
            ),
          ),
        ],
      ],
    );
  }
}

class AuthShell extends StatelessWidget {
  final String eyebrow;
  final String title;
  final String subtitle;
  final Widget child;
  final Widget? footer;
  final VoidCallback? onBack;

  const AuthShell({
    super.key,
    required this.eyebrow,
    required this.title,
    required this.subtitle,
    required this.child,
    this.footer,
    this.onBack,
  });

  @override
  Widget build(BuildContext context) {
    final viewInsets = MediaQuery.viewInsetsOf(context);
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: onBack == null
          ? null
          : AppBar(
              backgroundColor: Colors.transparent,
              leading: IconButton(
                onPressed: onBack,
                icon: const Icon(Icons.arrow_back_rounded),
              ),
            ),
      body: SafeArea(
        top: onBack == null,
        child: LayoutBuilder(
          builder: (context, constraints) => SingleChildScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: EdgeInsets.fromLTRB(20, onBack == null ? 28 : 4, 20, 28 + viewInsets.bottom),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 460),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Center(child: BrandMark()),
                    const SizedBox(height: 24),
                    Text(
                      eyebrow.toUpperCase(),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: AppColors.primary,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.2,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      title,
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.headlineSmall,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      subtitle,
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 24),
                    SectionCard(padding: const EdgeInsets.all(20), child: child),
                    if (footer != null) ...[const SizedBox(height: 16), footer!],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class FieldLabel extends StatelessWidget {
  final String text;

  const FieldLabel(this.text, {super.key});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 7),
      child: Text(
        text,
        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
      ),
    );
  }
}

class InlineMessage extends StatelessWidget {
  final String message;
  final bool error;

  const InlineMessage({super.key, required this.message, this.error = false});

  @override
  Widget build(BuildContext context) {
    final color = error ? AppColors.error : AppColors.success;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withValues(alpha: 0.18)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(error ? Icons.error_outline_rounded : Icons.check_circle_outline_rounded, color: color, size: 18),
          const SizedBox(width: 8),
          Expanded(child: Text(message, style: TextStyle(color: color, height: 1.35, fontSize: 13))),
        ],
      ),
    );
  }
}

class PageIntro extends StatelessWidget {
  final String eyebrow;
  final String title;
  final String? subtitle;
  final Widget? trailing;

  const PageIntro({
    super.key,
    required this.eyebrow,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                eyebrow.toUpperCase(),
                style: const TextStyle(
                  color: AppColors.primary,
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.1,
                ),
              ),
              const SizedBox(height: 5),
              Text(title, style: Theme.of(context).textTheme.headlineSmall),
              if (subtitle != null) ...[
                const SizedBox(height: 5),
                Text(subtitle!, style: Theme.of(context).textTheme.bodyMedium),
              ],
            ],
          ),
        ),
        if (trailing != null) ...[const SizedBox(width: 12), trailing!],
      ],
    );
  }
}

/// Clean bordered surface card used across RecycleX dashboards.
class SectionCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;

  const SectionCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final content = Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
        boxShadow: const [
          BoxShadow(color: Color(0x080F172A), blurRadius: 12, offset: Offset(0, 4)),
        ],
      ),
      child: child,
    );

    if (onTap == null) return content;
    return Material(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          width: double.infinity,
          padding: padding,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
            boxShadow: const [
              BoxShadow(color: Color(0x080F172A), blurRadius: 12, offset: Offset(0, 4)),
            ],
          ),
          child: child,
        ),
      ),
    );
  }
}

/// Consistent section heading with optional trailing action.
class SectionHeader extends StatelessWidget {
  final String title;
  final String? subtitle;
  final Widget? trailing;

  const SectionHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    final heading = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.textPrimary),
        ),
        if (subtitle != null) ...[
          const SizedBox(height: 2),
          Text(subtitle!, style: const TextStyle(fontSize: 12, color: AppColors.textMuted)),
        ],
      ],
    );

    return LayoutBuilder(
      builder: (context, constraints) {
        if (trailing == null || constraints.maxWidth >= 360) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [Expanded(child: heading), if (trailing != null) trailing!],
          );
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            heading,
            const SizedBox(height: 6),
            Align(alignment: Alignment.centerLeft, child: trailing!),
          ],
        );
      },
    );
  }
}

/// Compact metric tile driven strictly by real API data.
class MetricTile extends StatelessWidget {
  final String label;
  final String value;
  final Color accent;
  final IconData? icon;

  const MetricTile({
    super.key,
    required this.label,
    required this.value,
    this.accent = AppColors.primary,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  value,
                  style: TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    color: accent,
                    letterSpacing: -0.4,
                  ),
                ),
              ),
              if (icon != null) Icon(icon, color: accent, size: 18),
            ],
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w500,
              color: AppColors.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}

/// Semantic badge for pickup statuses, account statuses, and roles.
class StatusBadge extends StatelessWidget {
  final String label;
  final Color? colorOverride;

  const StatusBadge({
    super.key,
    required this.label,
    this.colorOverride,
  });

  @override
  Widget build(BuildContext context) {
    final style = _resolveStyle(label, colorOverride);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: style.bg,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        label.replaceAll('_', ' '),
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: style.fg,
          letterSpacing: 0.2,
        ),
      ),
    );
  }

  static ({Color bg, Color fg}) _resolveStyle(String raw, Color? accent) {
    if (accent != null) {
      return (bg: accent.withValues(alpha: 0.10), fg: accent);
    }
    switch (raw.toUpperCase()) {
      case 'COMPLETED':
      case 'ACTIVE':
        return (bg: const Color(0xFFDCFCE7), fg: const Color(0xFF166534));
      case 'PENDING':
      case 'PENDING_APPROVAL':
        return (bg: const Color(0xFFFEF3C7), fg: const Color(0xFF92400E));
      case 'ASSIGNED':
      case 'ACCEPTED':
      case 'IN_PROGRESS':
        return (bg: const Color(0xFFDBEAFE), fg: const Color(0xFF1E40AF));
      case 'CANCELLED':
      case 'REJECTED':
      case 'SUSPENDED':
      case 'DEACTIVATED':
        return (bg: const Color(0xFFFEE2E2), fg: const Color(0xFF991B1B));
      case 'EMERGENCY':
        return (bg: const Color(0xFFFFEDD5), fg: const Color(0xFF9A3412));
      default:
        return (bg: const Color(0xFFF1F5F9), fg: const Color(0xFF334155));
    }
  }
}

class LoadingStateView extends StatelessWidget {
  final String message;

  const LoadingStateView({super.key, this.message = 'Loading...'});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 28,
              height: 28,
              child: CircularProgressIndicator(strokeWidth: 2.5, color: AppColors.primary),
            ),
            const SizedBox(height: 12),
            Text(message, style: const TextStyle(color: AppColors.textSecondary, fontSize: 13)),
          ],
        ),
      ),
    );
  }
}

class EmptyStateView extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Widget? action;

  const EmptyStateView({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.action,
  });

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      child: Column(
        children: [
          Icon(icon, size: 36, color: AppColors.textMuted),
          const SizedBox(height: 10),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 13, color: AppColors.textSecondary, height: 1.4),
          ),
          if (action != null) ...[
            const SizedBox(height: 14),
            action!,
          ],
        ],
      ),
    );
  }
}

class ErrorStateView extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;

  const ErrorStateView({
    super.key,
    required this.message,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        children: [
          const Icon(Icons.error_outline_rounded, size: 32, color: AppColors.error),
          const SizedBox(height: 8),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 13, color: AppColors.textPrimary, height: 1.4),
          ),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: onRetry,
            icon: const Icon(Icons.refresh, size: 16),
            label: const Text('Retry'),
          ),
        ],
      ),
    );
  }
}

/// Reusable pickup summary card across Customer, Collector, and Company views.
class PickupSummaryCard extends StatelessWidget {
  final PickupModel pickup;
  final VoidCallback? onTap;
  final List<Widget> actions;
  final bool showCustomerInfo;
  final bool showCollectorInfo;

  const PickupSummaryCard({
    super.key,
    required this.pickup,
    this.onTap,
    this.actions = const [],
    this.showCustomerInfo = false,
    this.showCollectorInfo = true,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: SectionCard(
        onTap: onTap ?? () => showPickupDetailSheet(context, pickup),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    pickup.categoryLabel.isEmpty ? 'Pickup Request' : pickup.categoryLabel,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary,
                    ),
                  ),
                ),
                if (pickup.type == 'EMERGENCY') ...[
                  const StatusBadge(label: 'EMERGENCY'),
                  const SizedBox(width: 6),
                ],
                StatusBadge(label: pickup.status),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                const Icon(Icons.location_on_outlined, size: 15, color: AppColors.textMuted),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    pickup.addressLabel,
                    style: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                const Icon(Icons.schedule_outlined, size: 15, color: AppColors.textMuted),
                const SizedBox(width: 4),
                Text(
                  formatDateTime(pickup.scheduledDate),
                  style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
                if (pickup.actualWeightKg != null || pickup.estimatedWeightKg != null) ...[
                  const Text(' • ', style: TextStyle(color: AppColors.textMuted)),
                  Text(
                    pickup.actualWeightKg != null
                        ? '${pickup.actualWeightKg} kg actual'
                        : '${pickup.estimatedWeightKg} kg est.',
                    style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                  ),
                ],
              ],
            ),
            if (showCustomerInfo && pickup.customerName != null) ...[
              const SizedBox(height: 4),
              Text(
                'Customer: ${pickup.customerName}'
                '${pickup.customerPhone != null ? ' (${pickup.customerPhone})' : ''}',
                style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
            ],
            if (showCollectorInfo && pickup.collectorName != null) ...[
              const SizedBox(height: 4),
              Text(
                'Collector: ${pickup.collectorName}',
                style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
              ),
            ],
            if (actions.isNotEmpty) ...[
              const SizedBox(height: 10),
              const Divider(),
              const SizedBox(height: 10),
              Wrap(spacing: 8, runSpacing: 8, children: actions),
            ],
          ],
        ),
      ),
    );
  }
}

/// Modal bottom sheet showing full pickup details and status history timeline.
Future<void> showPickupDetailSheet(BuildContext context, PickupModel pickup) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AppColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
    ),
    builder: (ctx) => DraggableScrollableSheet(
      initialChildSize: 0.65,
      minChildSize: 0.4,
      maxChildSize: 0.9,
      expand: false,
      builder: (_, scrollController) => ListView(
        controller: scrollController,
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
        children: [
          Center(
            child: Container(
              width: 36,
              height: 4,
              decoration: BoxDecoration(
                color: AppColors.border,
                borderRadius: BorderRadius.circular(99),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: Text(
                  pickup.categoryLabel.isEmpty ? 'Pickup Details' : pickup.categoryLabel,
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary,
                  ),
                ),
              ),
              StatusBadge(label: pickup.status),
            ],
          ),
          const SizedBox(height: 16),
          _detailItem('Request ID', pickup.id),
          _detailItem('Type', pickup.type),
          _detailItem('Scheduled Date', formatDateTime(pickup.scheduledDate)),
          _detailItem('Address', pickup.addressLabel),
          if (pickup.estimatedWeightKg != null)
            _detailItem('Estimated Weight', '${pickup.estimatedWeightKg} kg'),
          if (pickup.actualWeightKg != null)
            _detailItem('Actual Weight', '${pickup.actualWeightKg} kg'),
          if (pickup.customerName != null)
            _detailItem(
              'Customer',
              '${pickup.customerName}${pickup.customerPhone != null ? ' • ${pickup.customerPhone}' : ''}',
            ),
          if (pickup.collectorName != null) _detailItem('Assigned Collector', pickup.collectorName!),
          if (pickup.companyName != null) _detailItem('Receiving Company', pickup.companyName!),
          if (pickup.notes != null && pickup.notes!.isNotEmpty) _detailItem('Notes', pickup.notes!),
          if (pickup.completedAt != null)
            _detailItem('Completed At', formatDateTime(pickup.completedAt)),
          if (pickup.statusHistory.isNotEmpty) ...[
            const SizedBox(height: 12),
            const Divider(),
            const SizedBox(height: 12),
            const Text(
              'Status History',
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            ...pickup.statusHistory.map(
              (entry) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    StatusBadge(label: entry.status),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            formatDateTime(entry.changedAt),
                            style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                          ),
                          if (entry.note != null && entry.note!.isNotEmpty)
                            Text(
                              entry.note!,
                              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    ),
  );
}

Widget _detailItem(String label, String value) {
  return Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 125,
          child: Text(
            label,
            style: const TextStyle(fontSize: 13, color: AppColors.textMuted),
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: AppColors.textPrimary,
            ),
          ),
        ),
      ],
    ),
  );
}

Future<bool> showConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  String confirmLabel = 'Confirm',
  bool destructive = false,
}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
      content: Text(message, style: const TextStyle(fontSize: 14, color: AppColors.textSecondary)),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
        ElevatedButton(
          onPressed: () => Navigator.pop(ctx, true),
          style: destructive
              ? ElevatedButton.styleFrom(backgroundColor: AppColors.error, foregroundColor: Colors.white)
              : null,
          child: Text(confirmLabel),
        ),
      ],
    ),
  );
  return result == true;
}

String formatDateTime(DateTime? d) {
  if (d == null) return '-';
  final local = d.toLocal();
  final y = local.year;
  final m = local.month.toString().padLeft(2, '0');
  final day = local.day.toString().padLeft(2, '0');
  final h = local.hour.toString().padLeft(2, '0');
  final min = local.minute.toString().padLeft(2, '0');
  return '$y-$m-$day $h:$min';
}

String friendlyApiError(Object error) {
  final cleaned = error
      .toString()
      .replaceFirst(RegExp(r'^ApiException\(\d+\):\s*'), '')
      .replaceFirst('Exception: ', '')
      .trim();

  final lower = cleaned.toLowerCase();
  if (lower.contains('socketexception') ||
      lower.contains('clientexception') ||
      lower.contains('connection refused') ||
      lower.contains('failed host lookup') ||
      lower.contains('network is unreachable') ||
      lower.contains('cannot connect to server')) {
    return 'Unable to connect to the server. Please check your connection and try again.';
  }
  if (lower.contains('timed out') || lower.contains('timeoutexception')) {
    return 'Connection timed out. Please check your connection and try again.';
  }
  if (cleaned.isEmpty) {
    return 'Something went wrong. Please try again.';
  }
  return cleaned;
}
