import Papa from 'papaparse';
import { DOMAIN_LABELS, type ReportData } from '@ppdk/shared-contracts';

/* UC10. Reports are made in the browser, so the server PC stays light (Table 7.2). */

type TitleOf = (pluginId: string) => string;

const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB');
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const minutes = (ms: number) => Math.round((ms / 60_000) * 10) / 10;

function fileName(report: ReportData, extension: string): string {
  const name = report.student.displayName.replace(/[^\p{L}\p{N}]+/gu, '-');
  return `PPDK-report-${name}-${report.generatedAt.slice(0, 10)}.${extension}`;
}

export function buildCsv(report: ReportData, titleOf: TitleOf): string {
  return Papa.unparse(
    report.logs.map((log) => ({
      Date: date(log.completedAt),
      Time: time(log.completedAt),
      Activity: titleOf(log.pluginId),
      Area: DOMAIN_LABELS[log.domain],
      Level: log.level,
      Questions: log.roundsTotal,
      'Right first time': log.correctFirstTry,
      Attempts: log.attempts,
      'Hints used': log.hintsUsed,
      Minutes: minutes(log.durationMs),
      Stars: log.stars,
    })),
    { escapeFormulae: true }, // A cell that starts with = could run in Excel.
  );
}

export async function downloadCsv(report: ReportData, titleOf: TitleOf): Promise<string> {
  const name = fileName(report, 'csv');
  // The byte order mark makes Excel read names with accents correctly.
  const url = URL.createObjectURL(new Blob(['\uFEFF', buildCsv(report, titleOf)], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}

export async function downloadPdf(report: ReportData, titleOf: TitleOf): Promise<string> {
  const { createPdf } = await import('./pdf');
  const name = fileName(report, 'pdf');
  createPdf(report, titleOf).save(name);
  return name;
}
