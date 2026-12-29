import { NextResponse } from 'next/server';
import { requireManager, route } from '@/lib/http';
import { previewQuarterSettlement } from '@/lib/quarter-service';
import { quarterSettlementCsv, quarterSettlementPdf } from '@/lib/report-export';

export const GET = route<{ id: string }>('Lỗi xem quyết toán quý', async (req, { id }) => {
  await requireManager();
  const report = await previewQuarterSettlement(id);
  const lines = report.lines;
  const format = new URL(req.url).searchParams.get('format') || 'csv';
  if (format === 'pdf') {
    const pdf = quarterSettlementPdf(`Quyet toan ${report.quarter.name}`, lines);
    const body = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
    return new NextResponse(body, {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="quarter-${id}.pdf"`,
      },
    });
  }
  return new NextResponse(quarterSettlementCsv(lines), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="quarter-${id}.csv"`,
    },
  });
});
