/** Client-side SVG/PNG export for rendered charts. */
const STYLE_PROPS = ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "font-family", "font-size", "font-weight"];

export function serializeSvg(svg: SVGSVGElement): { markup: string; width: number; height: number } {
  const rect = svg.getBoundingClientRect();
  const width = rect.width || Number(svg.getAttribute("width")) || 600;
  const height = rect.height || Number(svg.getAttribute("height")) || 300;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  // Inline computed styles: page CSS (and CSS variables) is absent in the file.
  const originals = [svg, ...Array.from(svg.querySelectorAll("*"))];
  const copies = [clone, ...Array.from(clone.querySelectorAll("*"))];
  originals.forEach((element, index) => {
    const style = window.getComputedStyle(element);
    for (const prop of STYLE_PROPS) {
      const value = style.getPropertyValue(prop);
      if (value) (copies[index] as SVGElement).style.setProperty(prop, value);
    }
  });

  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));

  return { markup: new XMLSerializer().serializeToString(clone), width, height };
}

function download(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadSvg(svg: SVGSVGElement, name: string) {
  const { markup } = serializeSvg(svg);
  download(URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" })), `${name}.svg`);
}

export function downloadPng(svg: SVGSVGElement, name: string, scale = 2) {
  const { markup, width, height } = serializeSvg(svg);
  const source = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(source);
    canvas.toBlob((blob) => {
      if (blob) download(URL.createObjectURL(blob), `${name}.png`);
    }, "image/png");
  };
  image.onerror = () => URL.revokeObjectURL(source);
  image.src = source;
}
