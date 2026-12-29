// 跨來源碰不到 contentWindow.print()，改由文件自己列印再通知；
// 列印對話框按取消也會觸發 afterprint，分不出有沒有真的印出來
const PRINT_SCRIPT = `<script>
addEventListener("afterprint", () => parent.postMessage("afterprint", "*"));
addEventListener("load", () => print());
</script>`;

/**
 * 用隱藏 iframe 印出一段 HTML。
 *
 * 綠界的列印頁禁止跨網域嵌入，所以用 srcdoc；條碼與 QR code 由它的程式畫出來，必須允許執行。
 */
export const printDocument = (html: string) =>
  new Promise<void>((resolve) => {
    const frame = document.createElement("iframe");

    // display: none 的 iframe 不會排版，印出來是空白；只能移到畫面外
    frame.style.border = "0";
    frame.style.bottom = "0";
    frame.style.height = "0";
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.width = "0";

    // 加 allow-same-origin 等於讓綠界的 HTML 在後台網域執行腳本
    frame.sandbox.add("allow-modals", "allow-scripts");

    const handleMessage = ({ data, source }: MessageEvent) => {
      if (source !== frame.contentWindow || data !== "afterprint") return;

      window.removeEventListener("message", handleMessage);
      frame.remove();
      resolve();
    };
    window.addEventListener("message", handleMessage);

    frame.srcdoc = html + PRINT_SCRIPT;
    document.body.appendChild(frame);
  });

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]!,
  );

export const printFields = (title: string, fields: string[][]) => {
  const rows = fields
    .map(
      ([label, value]) =>
        `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const printWindow = window.open("", "_blank");

  if (!printWindow) return;

  printWindow.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:sans-serif;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:8px;text-align:left}th{width:30%;background:#f4f4f4}</style></head><body><h1>${escapeHtml(title)}</h1><table>${rows}</table></body></html>`,
  );
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
};
