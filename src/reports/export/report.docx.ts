/**
 * Word export for reports.
 *
 * Split from `report.ts` so the OOXML library is only fetched when the user
 * actually exports — it is the largest dependency in the app and no screen
 * needs it to render.
 */
import type { Report, Topic } from '@/domain/types';
import type { Insight } from '@/analytics/compare';
import { blocksToDocxBlob } from './docx';
import { reportDocxMeta, reportToBlocks } from './report';

export async function reportToDocxBlob(
  report: Report,
  topics: Topic[],
  insights: Insight[] = [],
  displayName = '',
): Promise<Blob> {
  return blocksToDocxBlob(reportDocxMeta(report, displayName), reportToBlocks(report, topics, insights));
}
