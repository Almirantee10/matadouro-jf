/** Protege contra fórmulas injetadas ao abrir o CSV no Excel. */
export const celulaCsv = (v: unknown) => {
  const t = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`;
};
