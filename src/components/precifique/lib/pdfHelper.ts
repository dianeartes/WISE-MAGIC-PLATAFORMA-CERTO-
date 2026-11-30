import html2canvas from "html2canvas";
import jsPDF from "jspdf";

/**
 * Converts an image src to base64 Data URL to eliminate CORS/taint issues in html2canvas.
 */
export async function convertImgToDataUrl(src: string): Promise<string> {
  if (!src || src.startsWith("data:")) return src;

  try {
    const res = await fetch(src);
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === "string" ? reader.result : src);
      };
      reader.onerror = () => resolve(src);
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.warn("Falha ao converter imagem para DataURL:", src, err);
    return src;
  }
}

/**
 * Inlines all <img> tags inside an element to base64 data URLs.
 */
export async function inlineAllImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.src || img.src.startsWith("data:")) return;
      const dataUrl = await convertImgToDataUrl(img.src);
      if (dataUrl && dataUrl.startsWith("data:")) {
        img.src = dataUrl;
      }
    })
  );
}

export interface DownloadPdfOptions {
  targetWidthPx?: number;
  scale?: number;
}

/**
 * Generates and downloads a clean, multi-page or single-page A4 PDF from a DOM element
 * using an off-screen container to completely isolate the element from modal transforms,
 * dialog scrolling, and mobile viewport constraints.
 */
export async function downloadElementAsPdf(
  element: HTMLElement,
  fileName: string,
  options?: DownloadPdfOptions
): Promise<void> {
  const targetWidthPx = options?.targetWidthPx || 800;
  const scale = options?.scale || 2;

  // Clone element into an isolated offscreen container
  const clone = element.cloneNode(true) as HTMLElement;
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = `${targetWidthPx}px`;
  container.style.maxWidth = `${targetWidthPx}px`;
  container.style.minWidth = `${targetWidthPx}px`;
  container.style.backgroundColor = "#ffffff";
  container.style.color = "#1e3836";
  container.style.zIndex = "-9999";
  container.style.overflow = "visible";
  container.style.boxSizing = "border-box";
  container.appendChild(clone);
  document.body.appendChild(container);

  try {
    // Convert all images to base64 in the clone
    await inlineAllImages(clone);

    // Wait for layout and images to be painted
    await new Promise((resolve) => setTimeout(resolve, 80));

    const canvas = await html2canvas(clone, {
      scale: scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      width: targetWidthPx,
      windowWidth: targetWidthPx,
      scrollX: 0,
      scrollY: 0,
      logging: false,
      imageTimeout: 8000,
    });

    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = 210;
    const pdfHeight = 297;
    const imgWidth = pdfWidth;
    const totalImgHeightMm = (canvas.height * imgWidth) / canvas.width;

    if (totalImgHeightMm <= pdfHeight) {
      // Single page PDF
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      pdf.addImage(imgData, "JPEG", 0, 0, imgWidth, totalImgHeightMm);
    } else {
      // Multi-page clean slicing
      const pageHeightPx = (canvas.width * pdfHeight) / imgWidth;
      let renderedHeightPx = 0;

      while (renderedHeightPx < canvas.height) {
        const sliceHeightPx = Math.min(pageHeightPx, canvas.height - renderedHeightPx);
        const sliceCanvas = document.createElement("canvas");
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = sliceHeightPx;
        const ctx = sliceCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, sliceHeightPx);
          ctx.drawImage(
            canvas,
            0,
            renderedHeightPx,
            canvas.width,
            sliceHeightPx,
            0,
            0,
            canvas.width,
            sliceHeightPx
          );
        }

        const sliceImgData = sliceCanvas.toDataURL("image/jpeg", 0.95);
        const sliceHeightMm = (sliceHeightPx * imgWidth) / canvas.width;

        if (renderedHeightPx > 0) {
          pdf.addPage();
        }
        pdf.addImage(sliceImgData, "JPEG", 0, 0, imgWidth, sliceHeightMm);

        renderedHeightPx += sliceHeightPx;
      }
    }

    const safeFileName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
    pdf.save(safeFileName);
  } finally {
    container.remove();
  }
}
