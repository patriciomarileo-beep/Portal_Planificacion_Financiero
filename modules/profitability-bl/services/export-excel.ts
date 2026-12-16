/** Construye y descarga la exportación Excel de los datos del informe. */
export const downloadExcel = (
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
) => {
  const escape = (
    value: string | number,
  ) =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const html =
    `<html><head><meta charset="UTF-8"></head>` +
    `<body><table border="1"><thead><tr>` +
    headers
      .map((header) => `<th>${escape(header)}</th>`)
      .join("") +
    `</tr></thead><tbody>` +
    rows
      .map(
        (row) =>
          `<tr>${row
            .map((cell) => `<td>${escape(cell)}</td>`)
            .join("")}</tr>`,
      )
      .join("") +
    `</tbody></table></body></html>`;

  const url = URL.createObjectURL(
    new Blob(
      ["\ufeff", html],
      {
        type: "application/vnd.ms-excel;charset=utf-8",
      },
    ),
  );

  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename}.xls`;
  link.click();

  URL.revokeObjectURL(url);
};