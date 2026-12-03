import { toast } from 'sonner-native';

import { skippedSummary } from '@/utils/imageProviderChain';

import type { PaintResult } from './coverService';

/**
 * The success toast of a new picture: which AI painted it, and which AIs
 * placed before it in Profile > AI order were skipped and why. Without the
 * second line, a fallback looks as if the order was ignored.
 */
export const toastPainted = (title: string, { cover, skipped }: PaintResult): void => {
  const lines: string[] = [];
  if (cover.provider) lines.push(`Painted by ${cover.provider}`);
  if (skipped.length > 0) lines.push(`Skipped ${skippedSummary(skipped)}`);
  toast.success(title, { description: lines.length > 0 ? lines.join('\n') : undefined });
};
