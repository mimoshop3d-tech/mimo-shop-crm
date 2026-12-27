export function monthReference(date = new Date()) {
  const month = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(date);
  return `${month.charAt(0).toLocaleUpperCase("pt-BR")}${month.slice(1)}/${date.getFullYear()}`;
}

export function monthSlug(reference: string) {
  return reference
    .replace("/", "-")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

export function parseSemicolonCsv(content: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const text = content.replace(/^\uFEFF/, "");
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]!;
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === ";" && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error("O arquivo CSV contém aspas sem fechamento.");
  if (field || row.length) {
    row.push(field);
    if (row.some((value) => value.trim())) rows.push(row);
  }
  return rows;
}

export function readMonthHeader(content: string) {
  return (
    content.match(/mesReferencia["'\s:;,=]+([^"\r\n,;]+)/i)?.[1]?.trim() ??
    content.match(/m[eê]s de refer[eê]ncia:\s*([^\r\n]+)/i)?.[1]?.trim() ??
    "não informado"
  );
}
