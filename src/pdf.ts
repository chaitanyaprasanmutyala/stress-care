import { android } from "./android";
import { jsPDF } from "jspdf";
import type { Item } from "./model";
export async function download(items: Item[]) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const logo = new Image();
  logo.src = "./lotus.svg";
  await logo.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 124;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(logo, 0, 0, 160, 124);
  const mark = canvas.toDataURL();
  function header() {
    doc.addImage(mark, "PNG", 44, 32, 45, 35);
    doc
      .setTextColor("#204b34")
      .setFont("helvetica", "bold")
      .setFontSize(14)
      .text("STRESSCARE", 98, 55);
    doc.setFontSize(25).text("My Personal Calm Kit", 46, 103);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(12)
      .text(
        "Choose one activity. Take a few minutes and go at your own pace.",
        46,
        130,
      );
  }
  header();
  let y = 163;
  for (const item of items) {
    const lines: [string, boolean][] = [];
    for (const [i, s] of [item.name, item.description].entries()) {
      ctx.font = i ? "26px sans-serif" : "bold 32px sans-serif";
      let line = "";
      for (const word of s.split(/(\s+)/)) {
        if (ctx.measureText(line + word).width > 990 && line) {
          lines.push([line, !i]);
          line = "";
        }
        for (const c of word) {
          if (ctx.measureText(line + c).width > 990 || c === "\n") {
            lines.push([line, !i]);
            line = "";
          }
          if (c !== "\n") line += c;
        }
      }
      if (line) lines.push([line, !i]);
    }
    if (y + lines.length * 22 + 20 > 790) {
      doc.addPage();
      header();
      y = 163;
    }
    doc.setDrawColor("#b1c5ac").line(46, y, 548, y);
    y += 10;
    for (const [line, bold] of lines) {
      if (y > 780) {
        doc.addPage();
        header();
        y = 163;
      }
      if (/^[\x20-\x7E]*$/.test(line))
        doc
          .setFont("helvetica", bold ? "bold" : "normal")
          .setFontSize(bold ? 16 : 13)
          .text(line, 46, y + 16);
      else {
        canvas.width = 1000;
        canvas.height = 44;
        ctx.fillStyle = "#204b34";
        ctx.font = bold ? "bold 32px sans-serif" : "26px sans-serif";
        ctx.fillText(line, 0, 32);
        doc.addImage(canvas.toDataURL(), "PNG", 46, y, 500, 22);
      }
      y += 22;
    }
    y += 18;
  }
  if (android) android.saveKit(doc.output("datauristring").split(",")[1]);
  else doc.save("My Personal Calm Kit.pdf");
}
