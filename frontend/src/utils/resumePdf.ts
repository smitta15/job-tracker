import { ResumeContent, ResumeEntry, ResumeTemplateId } from "../types";
import { ATS_SECTION_HEADINGS, getResumeTemplate } from "./resumeTemplates";

const sanitizePdfText = (value: string): string =>
  value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2022●▪◦▸►]/g, "-")
    .replace(/\u2013|\u2014/g, "-")
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, " ")
    .replace(/[ \t]+/g, " ");

export const exportAtsResumePdf = async (
  content: ResumeContent,
  title: string,
  templateId?: ResumeTemplateId
): Promise<void> => {
  const { default: jsPDF } = await import("jspdf");
  const spec = getResumeTemplate(templateId || content.template);
  const { pdf } = spec;

  const doc = new jsPDF({ format: "a4", unit: "mm", orientation: "portrait" });
  const candidateName = sanitizePdfText(content.personal.name || title || "Resume").trim();

  doc.setProperties({
    title: `${candidateName} - Resume`,
    author: candidateName,
    subject: "ATS-Friendly Resume",
    creator: "JobTracker Resume Studio",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = pdf.marginMm;
  const maxWidth = pageWidth - margin * 2;
  const compactScale = spec.compact ? 0.86 : 1;

  let cursor = spec.topAccentBar ? margin + 1.5 : margin;

  if (spec.topAccentBar) {
    doc.setFillColor(pdf.accentRgb[0], pdf.accentRgb[1], pdf.accentRgb[2]);
    doc.rect(0, 0, pageWidth, 2.5, "F");
  }

  const ensureSpace = (neededHeight: number) => {
    if (cursor + neededHeight > pageHeight - margin) {
      doc.addPage();
      cursor = margin;
    }
  };

  const lineHeightFor = (fontSize: number) => (fontSize * 0.41 + 1.3) * compactScale;

  const writeText = (
    raw: string,
    options: {
      size?: number;
      bold?: boolean;
      italic?: boolean;
      color?: [number, number, number];
      indent?: number;
      align?: "left" | "center";
      font?: "helvetica" | "times" | "courier";
      widthLimit?: number;
    } = {}
  ) => {
    const clean = sanitizePdfText(raw).trim();
    if (!clean) return;
    const size = options.size ?? pdf.bodySize;
    const font = options.font ?? pdf.font;
    const style = options.bold && options.italic
      ? "bolditalic"
      : options.bold
        ? "bold"
        : options.italic
          ? "italic"
          : "normal";
    const color = options.color ?? pdf.bodyRgb;
    const indent = options.indent ?? 0;
    const widthLimit = options.widthLimit ?? maxWidth - indent;

    doc.setFont(font, style);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);

    const lines = doc.splitTextToSize(clean, widthLimit) as string[];
    const lh = lineHeightFor(size);
    lines.forEach((line) => {
      ensureSpace(lh);
      if (options.align === "center") {
        doc.text(line, pageWidth / 2, cursor, { align: "center" });
      } else {
        doc.text(line, margin + indent, cursor);
      }
      cursor += lh;
    });
  };

  // Header block
  writeText(candidateName, {
    size: pdf.nameSize,
    bold: true,
    color: pdf.accentRgb,
    align: spec.headerAlign,
  });

  const contactItems = [
    content.personal.email,
    content.personal.phone,
    content.personal.location,
    content.personal.linkedin,
    content.personal.portfolio,
  ]
    .map((item) => item.trim())
    .filter(Boolean);

  if (contactItems.length) {
    writeText(contactItems.join("  |  "), {
      size: pdf.metaSize,
      color: pdf.mutedRgb,
      align: spec.headerAlign,
    });
  }

  cursor += 1.2 * compactScale;
  doc.setDrawColor(pdf.accentRgb[0], pdf.accentRgb[1], pdf.accentRgb[2]);
  doc.setLineWidth(spec.doubleHeaderRule ? 0.65 : 0.35);
  doc.line(margin, cursor, pageWidth - margin, cursor);
  if (spec.doubleHeaderRule) {
    cursor += 0.9;
    doc.setLineWidth(0.2);
    doc.line(margin, cursor, pageWidth - margin, cursor);
  }
  cursor += 3.2 * compactScale;

  const drawSection = (heading: string) => {
    cursor += 2.2 * compactScale;
    ensureSpace(13);
    writeText(heading.toUpperCase(), {
      size: pdf.sectionSize,
      bold: true,
      color: pdf.accentRgb,
    });
    doc.setDrawColor(pdf.accentRgb[0], pdf.accentRgb[1], pdf.accentRgb[2]);
    doc.setLineWidth(pdf.sectionRuleWeight);
    doc.line(margin, cursor - 1.2, pageWidth - margin, cursor - 1.2);
    cursor += 1.8 * compactScale;
  };

  const drawEntry = (entry: ResumeEntry) => {
    const entryTitle = sanitizePdfText(entry.title || entry.organization || "Entry").trim();
    const dateText = sanitizePdfText(entry.date || "").trim();
    const orgLine = [entry.organization, entry.location]
      .map((item) => sanitizePdfText(item).trim())
      .filter(Boolean)
      .join(" - ");

    ensureSpace(11);

    const titleLh = lineHeightFor(pdf.entryTitleSize);
    let dateWidth = 0;
    if (dateText) {
      doc.setFont(pdf.dateFont || pdf.font, "normal");
      doc.setFontSize(pdf.metaSize);
      dateWidth = doc.getTextWidth(dateText) + 5;
    }

    doc.setFont(pdf.font, "bold");
    doc.setFontSize(pdf.entryTitleSize);
    doc.setTextColor(pdf.bodyRgb[0], pdf.bodyRgb[1], pdf.bodyRgb[2]);
    const titleLines = doc.splitTextToSize(entryTitle, Math.max(40, maxWidth - dateWidth)) as string[];

    titleLines.forEach((line, index) => {
      ensureSpace(titleLh);
      doc.setFont(pdf.font, "bold");
      doc.setFontSize(pdf.entryTitleSize);
      doc.setTextColor(pdf.bodyRgb[0], pdf.bodyRgb[1], pdf.bodyRgb[2]);
      doc.text(line, margin, cursor);

      if (index === 0 && dateText) {
        doc.setFont(pdf.dateFont || pdf.font, "normal");
        doc.setFontSize(pdf.metaSize);
        doc.setTextColor(pdf.mutedRgb[0], pdf.mutedRgb[1], pdf.mutedRgb[2]);
        doc.text(dateText, pageWidth - margin, cursor, { align: "right" });
      }
      cursor += titleLh;
    });

    if (orgLine && orgLine !== entryTitle) {
      writeText(orgLine, {
        size: pdf.metaSize,
        italic: pdf.font === "times",
        color: pdf.mutedRgb,
      });
    }

    const bulletLines = entry.description
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const bodyLh = lineHeightFor(pdf.bodySize);
    const bulletIndent = 4.6;
    bulletLines.forEach((rawLine) => {
      const cleanLine = sanitizePdfText(rawLine.replace(/^[•●▪◦*-]\s*/, "")).trim();
      if (!cleanLine) return;
      doc.setFont(pdf.font, "normal");
      doc.setFontSize(pdf.bodySize);
      doc.setTextColor(pdf.bodyRgb[0], pdf.bodyRgb[1], pdf.bodyRgb[2]);
      const wrapped = doc.splitTextToSize(cleanLine, maxWidth - bulletIndent) as string[];
      wrapped.forEach((line, index) => {
        ensureSpace(bodyLh);
        if (index === 0) {
          doc.text("\u2022", margin + 1.3, cursor);
        }
        doc.text(line, margin + bulletIndent, cursor);
        cursor += bodyLh;
      });
    });

    cursor += 1.6 * compactScale;
  };

  const ordered = [...content.sectionOrder];
  for (const key of ["summary", "experience", "projects", "education", "skills", "certifications", "achievements"]) {
    if (!ordered.includes(key)) ordered.push(key);
  }
  content.customSections.forEach((custom) => {
    const key = `custom:${custom.id}`;
    if (!ordered.includes(key)) ordered.push(key);
  });

  for (const key of ordered) {
    if (key === "summary" && content.summary.trim()) {
      drawSection(ATS_SECTION_HEADINGS.summary);
      writeText(content.summary, { size: pdf.bodySize });
      cursor += 1.2 * compactScale;
    } else if (key === "skills" && content.skills.length) {
      drawSection(ATS_SECTION_HEADINGS.skills);
      writeText(content.skills.join(pdf.skillsSeparator), { size: pdf.bodySize });
      cursor += 1.2 * compactScale;
    } else if (key in ATS_SECTION_HEADINGS) {
      const entries = content[key as "experience" | "projects" | "education" | "certifications" | "achievements"];
      if (entries?.length) {
        drawSection(ATS_SECTION_HEADINGS[key]);
        entries.forEach(drawEntry);
      }
    } else if (key.startsWith("custom:")) {
      const custom = content.customSections.find((item) => `custom:${item.id}` === key);
      if (custom?.entries.length) {
        drawSection(custom.title);
        custom.entries.forEach(drawEntry);
      }
    }
  }

  const fileName = candidateName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  doc.save(`${fileName || "resume"}-${spec.id}.pdf`);
};
