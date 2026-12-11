"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { secondaryButtonClass } from "@/components/ui/styles";

type ReportData = {
  title: string;
  subtitle: string;
  columns: string[];
  rows: string[][];
  summary: { label: string; value: string }[];
};

export function PdfExportButton({
  report,
  params = {},
  fileName,
  label = "Export PDF",
}: {
  report: string;
  params?: Record<string, string>;
  fileName: string;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function exportPdf() {
    setBusy(true);
    setError("");

    try {
      const query = new URLSearchParams(params);
      const response = await fetch(
        `/api/reports/${encodeURIComponent(report)}?${query.toString()}`,
      );
      const result = (await response.json()) as ReportData | { error?: string };
      if (!response.ok || !("columns" in result)) {
        throw new Error("error" in result ? result.error : "Could not prepare this report.");
      }

      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const data = result as ReportData;
      const doc = new jsPDF({
        orientation: data.columns.length > 5 ? "landscape" : "portrait",
        unit: "mm",
        format: "a4",
      });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 14;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text(data.title, margin, 17);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(95, 105, 120);
      doc.text(data.subtitle, margin, 23);
      doc.text(`Generated ${new Date().toLocaleString()}`, margin, 28);

      let tableTop = 34;
      if (data.summary.length > 0) {
        const gap = 4;
        const cardWidth = (pageWidth - margin * 2 - gap * (data.summary.length - 1)) / data.summary.length;
        const cardTop = 33;
        data.summary.forEach((item, index) => {
          const x = margin + index * (cardWidth + gap);
          doc.setDrawColor(220, 225, 232);
          doc.setFillColor(248, 249, 251);
          doc.roundedRect(x, cardTop, cardWidth, 14, 1, 1, "FD");
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7);
          doc.setTextColor(105, 115, 128);
          doc.text(item.label, x + 3, cardTop + 5);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(9);
          doc.setTextColor(25, 35, 50);
          doc.text(item.value, x + 3, cardTop + 10.5, {
            maxWidth: cardWidth - 6,
          });
        });
        tableTop = cardTop + 19;
      }

      autoTable(doc, {
        head: [data.columns],
        body: data.rows,
        startY: tableTop,
        margin: { left: margin, right: margin, bottom: 14 },
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: data.columns.length > 6 ? 6.5 : 8,
          cellPadding: 2.2,
          overflow: "linebreak",
          textColor: [45, 55, 70],
          lineColor: [226, 230, 236],
          lineWidth: 0.15,
        },
        headStyles: {
          fillColor: [31, 41, 55],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
        alternateRowStyles: { fillColor: [247, 248, 250] },
      });

      const pageCount = doc.getNumberOfPages();
      for (let page = 1; page <= pageCount; page += 1) {
        doc.setPage(page);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(130, 138, 150);
        doc.text(
          `Rently · Page ${page} of ${pageCount}`,
          pageWidth - margin,
          doc.internal.pageSize.getHeight() - 7,
          { align: "right" },
        );
      }

      doc.save(`${fileName}.pdf`);
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : "Could not export this report.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={exportPdf}
        disabled={busy}
        className={secondaryButtonClass}
      >
        <FileDown className="h-4 w-4" />
        {busy ? "Preparing PDF…" : label}
      </button>
      {error ? (
        <p role="alert" className="max-w-56 text-xs text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}