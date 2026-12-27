import { jsPDF } from "jspdf";
import {
  calculateBalance,
  formatDate,
  formatMoney,
  sumEntries,
  type InventoryItem,
  type PanelData,
} from "./business";

export type OverviewExportPeriod = "current-month" | "last-three-months" | string[];

type MaterialLine = {
  sortDate: string;
  date: string;
  name: string;
  activity: string;
  quantity: number;
  unit: string;
  amount: number | null;
};

type StatementMovement = {
  sortDate: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  type: "income" | "expense";
};

export type MonthlyOverviewStatement = {
  month: Date;
  competence: string;
  openingBalance: number;
  income: number;
  expenses: number;
  closingBalance: number;
  netProfit: number;
  orderCount: number;
  completedSales: number;
  materials: MaterialLine[];
  movements: StatementMovement[];
};

const INK: [number, number, number] = [59, 32, 84];
const RULE: [number, number, number] = [229, 224, 236];
const PAGE_MARGIN = 18;

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function valueMonthKey(value: string) {
  const date = value.length > 10 ? new Date(value) : new Date(`${value.slice(0, 10)}T12:00:00`);
  return monthKey(date);
}

function monthName(date: Date) {
  const value = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(date);
  return `${value.charAt(0).toLocaleUpperCase("pt-BR") + value.slice(1)}/${date.getFullYear()}`;
}

function getMonths(period: OverviewExportPeriod, issuedAt: Date) {
  if (Array.isArray(period)) {
    const selected = [...new Set(period)].sort();
    if (selected.length === 0 || selected.some((value) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(value))) {
      throw new Error("Selecione pelo menos um mês válido para gerar o PDF.");
    }
    return selected.map((value) => {
      const [year, month] = value.split("-").map(Number);
      return new Date(year!, month! - 1, 1);
    });
  }
  const startOffset = period === "current-month" ? 0 : -2;
  const count = period === "current-month" ? 1 : 3;
  return Array.from(
    { length: count },
    (_, index) => new Date(issuedAt.getFullYear(), issuedAt.getMonth() + startOffset + index, 1),
  );
}

function materialCostPerUnit(item: InventoryItem) {
  return item.total_cost !== null && item.quantity_purchased > 0
    ? item.total_cost / item.quantity_purchased
    : null;
}

function getMaterialLines(data: PanelData, key: string): MaterialLine[] {
  const initialPurchases = data.inventory
    .filter((item) => valueMonthKey(item.created_at) === key && item.quantity_purchased > 0)
    .map((item) => ({
      sortDate: item.created_at,
      date: formatDate(item.created_at),
      name: item.name,
      activity: "Compra registrada",
      quantity: item.quantity_purchased,
      unit: item.unit,
      amount: item.total_cost,
    }));
  const itemsById = new Map(data.inventory.map((item) => [item.id, item]));
  const inventoryMovements = data.movements.flatMap((movement) => {
    if (valueMonthKey(movement.created_at) !== key) return [];
    const item = itemsById.get(movement.item_id);
    if (!item) return [];
    const cost = materialCostPerUnit(item);
    const activity =
      movement.movement_type === "entry"
        ? "Compra / reposição"
        : movement.movement_type === "consumption"
          ? "Consumo"
          : movement.movement_type === "loss"
            ? "Perda"
            : "Ajuste";
    return [
      {
        sortDate: movement.created_at,
        date: formatDate(movement.created_at),
        name: item.name,
        activity,
        quantity: Math.abs(movement.quantity),
        unit: item.unit,
        amount: cost === null ? null : cost * Math.abs(movement.quantity),
      },
    ];
  });
  return [...initialPurchases, ...inventoryMovements].sort((a, b) =>
    a.sortDate.localeCompare(b.sortDate),
  );
}

export function createMonthlyOverviewStatements(
  data: PanelData,
  period: OverviewExportPeriod,
  issuedAt: Date,
): MonthlyOverviewStatement[] {
  return getMonths(period, issuedAt).map((month) => {
    const key = monthKey(month);
    const monthlyEntries = data.finances.filter((entry) => valueMonthKey(entry.entry_date) === key);
    const previousEntries = data.finances.filter((entry) => valueMonthKey(entry.entry_date) < key);
    const income = sumEntries(monthlyEntries, "income");
    const expenses = sumEntries(monthlyEntries, "expense");
    const openingBalance = calculateBalance(data.settings?.opening_balance ?? 0, previousEntries);
    const closingBalance = openingBalance + income - expenses;
    const monthlyOrders = data.orders.filter((order) => valueMonthKey(order.order_date) === key);

    return {
      month,
      competence: monthName(month),
      openingBalance,
      income,
      expenses,
      closingBalance,
      netProfit: income - expenses,
      orderCount: monthlyOrders.length,
      completedSales: monthlyOrders.filter((order) => order.status === "completed").length,
      materials: getMaterialLines(data, key),
      movements: monthlyEntries
        .map((entry): StatementMovement => ({
          sortDate: entry.entry_date,
          date: formatDate(entry.entry_date),
          description: entry.description,
          category:
            entry.channel && entry.channel !== entry.category
              ? `${entry.category} · ${entry.channel}`
              : entry.category,
          amount: entry.amount,
          type: entry.entry_type === "income" ? "income" : "expense",
        }))
        .sort((a, b) => a.sortDate.localeCompare(b.sortDate)),
    };
  });
}

function drawSectionHeading(doc: jsPDF, label: string, y: number) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text(label, PAGE_MARGIN, y);
  return y + 6;
}

function drawRule(doc: jsPDF, y: number, x1 = PAGE_MARGIN, x2 = 210 - PAGE_MARGIN) {
  doc.setDrawColor(...RULE);
  doc.setLineWidth(0.2);
  doc.line(x1, y, x2, y);
}

function drawHeader(
  doc: jsPDF,
  statement: MonthlyOverviewStatement,
  issuedAt: Date,
  logoDataUrl: string,
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), "F");
  doc.addImage(logoDataUrl, "PNG", PAGE_MARGIN, 12, 25, 25, "mimo-shop-logo");
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Demonstrativo Mensal — Visão Geral", 48, 19);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 88, 111);
  doc.text("COMPETÊNCIA", 48, 28);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text(statement.competence, 48, 33);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 88, 111);
  doc.text("EMITIDO EM", 139, 28);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text(formatDate(issuedAt.toISOString()), 139, 33);
  drawRule(doc, 43);
}

function drawSummary(doc: jsPDF, statement: MonthlyOverviewStatement, startY: number) {
  const metrics = [
    ["Saldo anterior", formatMoney(statement.openingBalance)],
    ["Total de entradas", formatMoney(statement.income)],
    ["Total de saídas", formatMoney(statement.expenses)],
    ["Saldo final do mês", formatMoney(statement.closingBalance)],
    ["Lucro líquido do período", formatMoney(statement.netProfit)],
    ["Total de pedidos", String(statement.orderCount)],
    ["Quantidade de vendas concluídas", String(statement.completedSales)],
  ] as const;
  const columnGap = 8;
  const columnWidth = (doc.internal.pageSize.getWidth() - PAGE_MARGIN * 2 - columnGap) / 2;
  const rowHeight = 10.5;

  metrics.forEach(([label, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = PAGE_MARGIN + column * (columnWidth + columnGap);
    const y = startY + row * rowHeight;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(label, x, y);
    doc.setFont("courier", "bold");
    doc.setFontSize(9);
    doc.text(value, x + columnWidth, y, { align: "right" });
    drawRule(doc, y + 3, x, x + columnWidth);
  });
  return startY + 4 * rowHeight + 1;
}

function materialRowHeight(doc: jsPDF, item: MaterialLine, scale: number) {
  const fontSize = 7.5 * scale;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(fontSize);
  const materialLines = doc.splitTextToSize(`${item.date} · ${item.name}`, 69);
  const activityLines = doc.splitTextToSize(item.activity, 36);
  return Math.max(
    6 * scale,
    Math.max(materialLines.length, activityLines.length) * fontSize * 0.4 + 1,
  );
}

function drawMaterials(doc: jsPDF, materials: MaterialLine[], startY: number, scale: number) {
  let y = drawSectionHeading(doc, "MATERIAIS E INSUMOS DO MÊS", startY);
  const x = PAGE_MARGIN;
  const materialWidth = 71;
  const activityWidth = 38;
  const quantityWidth = 34;
  const tableWidth = 174;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7 * scale);
  doc.setTextColor(100, 88, 111);
  doc.text("MATERIAL / INSUMO", x, y);
  doc.text("MOVIMENTAÇÃO", x + materialWidth, y);
  doc.text("QUANTIDADE", x + materialWidth + activityWidth + quantityWidth, y, {
    align: "right",
  });
  doc.text("VALOR GASTO", x + tableWidth, y, { align: "right" });
  y += 3;
  drawRule(doc, y, x, x + tableWidth);
  y += 5;

  if (materials.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8 * scale);
    doc.setTextColor(...INK);
    doc.text("Nenhuma movimentação de materiais neste período.", x, y);
    return y + 7 * scale;
  }

  materials.forEach((item) => {
    const fontSize = 7.5 * scale;
    const rowHeight = materialRowHeight(doc, item, scale);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(...INK);
    doc.text(doc.splitTextToSize(`${item.date} · ${item.name}`, materialWidth - 2), x, y, {
      lineHeightFactor: 1.05,
    });
    doc.text(doc.splitTextToSize(item.activity, activityWidth - 2), x + materialWidth, y, {
      lineHeightFactor: 1.05,
    });
    doc.setFont("courier", "normal");
    doc.setFontSize(fontSize);
    doc.text(
      `${item.quantity.toLocaleString("pt-BR")} ${item.unit}`,
      x + materialWidth + activityWidth + quantityWidth,
      y,
      { align: "right" },
    );
    doc.setFont("courier", "bold");
    doc.setFontSize(fontSize);
    doc.text(item.amount === null ? "Não informado" : formatMoney(item.amount), x + tableWidth, y, {
      align: "right",
    });
    y += rowHeight;
    drawRule(doc, y - 2, x, x + tableWidth);
  });
  return y;
}

function movementRowHeight(doc: jsPDF, movement: StatementMovement, scale: number) {
  const fontSize = 7.5 * scale;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(fontSize);
  const descriptionLines = doc.splitTextToSize(movement.description, 73);
  const categoryLines = doc.splitTextToSize(movement.category, 43);
  return Math.max(
    6 * scale,
    Math.max(descriptionLines.length, categoryLines.length) * fontSize * 0.4 + 1,
  );
}

function drawMovements(doc: jsPDF, movements: StatementMovement[], startY: number, scale: number) {
  let y = drawSectionHeading(doc, "HISTÓRICO DE MOVIMENTAÇÕES", startY);
  const x = PAGE_MARGIN;
  const dateWidth = 22;
  const descriptionWidth = 75;
  const categoryWidth = 45;
  const tableWidth = doc.internal.pageSize.getWidth() - PAGE_MARGIN * 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7 * scale);
  doc.setTextColor(100, 88, 111);
  doc.text("DATA", x, y);
  doc.text("DESCRIÇÃO", x + dateWidth, y);
  doc.text("CANAL / CATEGORIA", x + dateWidth + descriptionWidth, y);
  doc.text("VALOR", x + tableWidth, y, { align: "right" });
  y += 3;
  drawRule(doc, y, x, x + tableWidth);
  y += 5;

  if (movements.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8 * scale);
    doc.setTextColor(...INK);
    doc.text("Nenhuma movimentação financeira neste período.", x, y);
    return;
  }

  const valueWidth = tableWidth - dateWidth - descriptionWidth - categoryWidth;
  movements.forEach((movement) => {
    const fontSize = 7.5 * scale;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    const descriptionLines = doc.splitTextToSize(movement.description, descriptionWidth - 2);
    const categoryLines = doc.splitTextToSize(movement.category, categoryWidth - 2);
    const rowHeight = movementRowHeight(doc, movement, scale);

    doc.setTextColor(...INK);
    doc.text(movement.date, x, y);
    doc.text(descriptionLines, x + dateWidth, y, { lineHeightFactor: 1.05 });
    doc.text(categoryLines, x + dateWidth + descriptionWidth, y, { lineHeightFactor: 1.05 });
    doc.setFont("courier", "bold");
    doc.setFontSize(fontSize);
    doc.text(
      `${movement.type === "income" ? "+" : "-"}${formatMoney(movement.amount)}`,
      x + tableWidth,
      y,
      { align: "right", maxWidth: valueWidth },
    );
    y += rowHeight;
    drawRule(doc, y - 2, x, x + tableWidth);
  });
}

function fitTableScale(doc: jsPDF, statement: MonthlyOverviewStatement, startY: number) {
  const footerTop = doc.internal.pageSize.getHeight() - 16;
  for (let scale = 1; scale >= 0.6; scale -= 0.025) {
    const materialHeight =
      6 +
      8 +
      (statement.materials.length === 0
        ? 7 * scale
        : statement.materials.reduce(
            (height, item) => height + materialRowHeight(doc, item, scale),
            0,
          ));
    const movementHeight =
      6 +
      8 +
      (statement.movements.length === 0
        ? 7 * scale
        : statement.movements.reduce(
            (height, movement) => height + movementRowHeight(doc, movement, scale),
            0,
          ));
    if (startY + materialHeight + 4 + movementHeight <= footerTop) return scale;
  }
  throw new Error(
    `O mês ${statement.competence} tem movimentações demais para caber em uma folha legível.`,
  );
}

export function createOverviewPdf(
  data: PanelData,
  period: OverviewExportPeriod,
  issuedAt: Date,
  logoDataUrl: string,
) {
  const statements = createMonthlyOverviewStatements(data, period, issuedAt);
  const doc = new jsPDF({ format: "a4", unit: "mm", compress: false });

  statements.forEach((statement, index) => {
    if (index > 0) doc.addPage();
    drawHeader(doc, statement, issuedAt, logoDataUrl);
    const summaryY = drawSectionHeading(doc, "RESUMO DO MÊS", 51);
    const afterSummary = drawSummary(doc, statement, summaryY);
    const materialsStartY = afterSummary + 4;
    const scale = fitTableScale(doc, statement, materialsStartY);
    const afterMaterials = drawMaterials(doc, statement.materials, materialsStartY, scale);
    drawMovements(doc, statement.movements, afterMaterials + 4, scale);
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 88, 111);
    doc.text(`Folha ${index + 1} de ${statements.length}`, 210 - PAGE_MARGIN, pageHeight - 9, {
      align: "right",
    });
  });

  return doc.output("blob");
}
