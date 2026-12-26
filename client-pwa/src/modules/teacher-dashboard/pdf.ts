import { jsPDF } from 'jspdf';
import { autoTable, type UserOptions } from 'jspdf-autotable';
import { DOMAIN_LABELS, type ReportData } from '@ppdk/shared-contracts';
import { BADGES } from '../reward-system/RewardSystemModule';

const MARGIN = 18;
const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB');

/** One report for a parent meeting: a summary first, then every activity. */
export function createPdf(report: ReportData, titleOf: (pluginId: string) => string): jsPDF {
  const { student, totals, byDomain, byWeek, badges, logs } = report;
  const pdf = new jsPDF();
  const table = (options: UserOptions) =>
    autoTable(pdf, {
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      theme: 'plain',
      styles: { fontSize: 10, cellPadding: 1.8, textColor: '#17303f' },
      headStyles: { fontStyle: 'bold', lineWidth: { bottom: 0.4 }, lineColor: '#14506b' },
      bodyStyles: { lineWidth: { bottom: 0.1 }, lineColor: '#c4d5da' },
      ...options,
    });
  const nextY = () => (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  const heading = (text: string, y: number) => {
    pdf.setFont('helvetica', 'bold').setFontSize(13).text(text, MARGIN, y);
    return y + 3;
  };

  pdf.setTextColor('#17303f').setFont('helvetica', 'bold').setFontSize(20);
  pdf.text(`Progress report: ${student.displayName}`, MARGIN, 24);
  pdf.setFont('helvetica', 'normal').setFontSize(11);
  pdf.text(`PPDK USM. Made on ${date(report.generatedAt)}.`, MARGIN, 32);
  const accuracy = totals.accuracy === null ? '' : ` ${totals.accuracy}% of questions were right the first time.`;
  pdf.text(
    pdf.splitTextToSize(
      `${student.displayName} finished ${totals.activities} activities in ${totals.minutes} minutes and earned ${totals.stars} stars.${accuracy}`,
      210 - 2 * MARGIN,
    ),
    MARGIN,
    42,
  );

  table({
    startY: heading('By area', 60),
    head: [['Area', 'Activities', 'Right first time', '']],
    body: byDomain.map((row) => [DOMAIN_LABELS[row.domain], row.activities, row.accuracy === null ? 'Not played' : `${row.accuracy}%`, '']),
    columnStyles: { 3: { cellWidth: 70 } },
    didDrawCell: ({ section, column, row, cell }) => {
      const value = byDomain[row.index]?.accuracy;
      if (section !== 'body' || column.index !== 3 || !value) return;
      pdf.setFillColor('#2f7391').rect(cell.x + 2, cell.y + cell.height / 2 - 1.6, (cell.width - 4) * (value / 100), 3.2, 'F');
    },
  });
  table({
    startY: heading('By week', nextY()),
    head: [['Week of', 'Activities', 'Right first time']],
    body: byWeek.map((row) => [date(row.weekStart), row.activities, `${row.accuracy}%`]),
  });
  if (badges.length > 0) {
    const y = nextY();
    heading('Badges', y);
    pdf.setFont('helvetica', 'normal').setFontSize(11).text(badges.map((id) => BADGES[id].title).join(', '), MARGIN, y + 7);
  }

  pdf.addPage();
  table({
    startY: heading('Every activity', 24),
    head: [['Date', 'Activity', 'Level', 'Right first time', 'Attempts', 'Hints', 'Stars']],
    body: logs.map((log) => [date(log.completedAt), titleOf(log.pluginId), log.level, `${log.correctFirstTry} of ${log.roundsTotal}`, log.attempts, log.hintsUsed, log.stars]),
  });

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page).setFont('helvetica', 'normal').setFontSize(9);
    pdf.text(`Page ${page} of ${pages}`, 210 - MARGIN, 287, { align: 'right' });
  }
  return pdf;
}
