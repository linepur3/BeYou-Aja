type CsvValue = string | number;

const encodeCsvCell = (value: CsvValue) => {
  const text = String(value);
  const safeText = typeof value === "string" &&
    (/^[\t\r\n]/.test(text) || /^\s*[=+\-@]/.test(text))
    ? `'${text}`
    : text;
  return `"${safeText.replaceAll('"', '""')}"`;
};

export const downloadCsv = (rows: readonly (readonly CsvValue[])[], filename: string) => {
  const csv = rows.map((row) => row.map(encodeCsvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};
