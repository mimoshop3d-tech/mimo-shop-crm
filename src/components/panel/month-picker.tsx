import { useMemo } from "react";

function monthValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(value: string) {
  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    new Date(year!, month! - 1, 1),
  );
}

export function MonthPicker({
  selectedMonths,
  onChange,
  label = "Meses do PDF",
}: {
  selectedMonths: string[];
  onChange: (months: string[]) => void;
  label?: string;
}) {
  const months = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 25 }, (_, index) =>
      monthValue(new Date(now.getFullYear(), now.getMonth() + index - 12, 1)),
    );
  }, []);

  return (
    <fieldset className="min-w-0 rounded-2xl border border-[#C69FD5]/40 bg-white/70 p-4">
      <legend className="px-1 text-sm font-bold text-[#3B2054]">{label}</legend>
      <p className="mb-3 text-xs text-muted-foreground">
        Marque um ou mais meses. Cada mês selecionado terá sua própria página no PDF.
      </p>
      <div className="grid max-h-56 gap-2 overflow-y-auto pr-2 sm:grid-cols-2">
        {months.map((month) => (
          <label
            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[#C69FD5]/15"
            key={month}
          >
            <input
              type="checkbox"
              checked={selectedMonths.includes(month)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...new Set([...selectedMonths, month])].sort()
                    : selectedMonths.filter((selected) => selected !== month),
                )
              }
            />
            <span className="capitalize">{monthLabel(month)}</span>
          </label>
        ))}
      </div>
      {selectedMonths.length === 0 && (
        <p className="mt-3 text-sm font-semibold text-destructive" role="alert">
          Selecione pelo menos um mês para continuar.
        </p>
      )}
    </fieldset>
  );
}
