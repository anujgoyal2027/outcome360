import { jsPDF } from 'jspdf';

export function downloadBlankOmrPdf(params: {
  courseCode: string;
  sectionName: string;
  assessmentType: string;
  assessmentTitle: string;
  studentRollNo?: string;
  studentName?: string;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Top Header Banner
  doc.setFillColor(241, 90, 36);
  doc.rect(12, 10, 186, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('OUTCOME360', 16, 19);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('OMR ANSWER SHEET (Q1–Q60) • LOVELY PROFESSIONAL UNIVERSITY', 16, 25);

  // Metadata Box
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`Course: ${params.courseCode} • ${params.sectionName}`, 14, 37);
  doc.text(`Assessment: ${params.assessmentType} — ${params.assessmentTitle}`, 90, 37);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Student: ${params.studentRollNo ? `${params.studentRollNo} (${params.studentName ?? ''})` : '___________________________'}`,
    14,
    43
  );
  doc.line(12, 46, 198, 46);

  // 3 Columns x 20 Questions = 60 Questions (Q1-Q60)
  const colStarts = [14, 78, 142];
  const opts = ['A', 'B', 'C', 'D'];
  const startY = 54;
  const rowHeight = 11.2;

  for (let q = 1; q <= 60; q++) {
    const colIdx = Math.floor((q - 1) / 20);
    const rowIdx = (q - 1) % 20;
    const x = colStarts[colIdx];
    const y = startY + rowIdx * rowHeight;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Q${q}`, x, y + 1.5);

    opts.forEach((opt, oIdx) => {
      const cx = x + 14 + oIdx * 10.5;
      doc.setDrawColor(100, 116, 139);
      doc.setLineWidth(0.35);
      doc.circle(cx, y, 3.2, 'S');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text(opt, cx - 1.2, y + 1);
    });
  }

  const safeCourse = params.courseCode.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeType = params.assessmentType.replace(/[^a-zA-Z0-9_-]/g, '');
  doc.save(`${safeCourse}-${safeType}-OUTCOME360-OMR.pdf`);
}
