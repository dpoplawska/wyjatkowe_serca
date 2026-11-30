import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  TextField,
} from "@mui/material";
import { API } from "../../app/config.ts";

export const GENERAL_DONATION = "Darowizna ogólna";

type Props = {
  open: boolean;
  onClose: () => void;
  password: string;
  beneficiaries: string[];
  // Pre-filled from the table's filters every time the dialog opens.
  initialFrom: string;
  initialTo: string;
  initialBeneficiary: string;
};

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const PRESETS: { label: string; range: () => [string, string] }[] = [
  {
    label: "Ten miesiąc",
    range: () => {
      const now = new Date();
      return [iso(new Date(now.getFullYear(), now.getMonth(), 1)), iso(now)];
    },
  },
  {
    label: "Poprzedni miesiąc",
    range: () => {
      const now = new Date();
      return [
        iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        iso(new Date(now.getFullYear(), now.getMonth(), 0)),
      ];
    },
  },
  {
    label: "Ten rok",
    range: () => {
      const now = new Date();
      return [iso(new Date(now.getFullYear(), 0, 1)), iso(now)];
    },
  },
  {
    label: "Poprzedni rok",
    range: () => {
      const year = new Date().getFullYear() - 1;
      return [iso(new Date(year, 0, 1)), iso(new Date(year, 11, 31))];
    },
  },
];

export default function ExportPaymentsDialog({
  open,
  onClose,
  password,
  beneficiaries,
  initialFrom,
  initialTo,
  initialBeneficiary,
}: Props) {
  const [[from, to], setRange] = useState<[string, string]>([initialFrom, initialTo]);
  const [beneficiary, setBeneficiary] = useState(initialBeneficiary);
  const [onlyConfirmed, setOnlyConfirmed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setRange([initialFrom, initialTo]);
      setBeneficiary(initialBeneficiary);
      setError("");
    }
  }, [open, initialFrom, initialTo, initialBeneficiary]);

  const today = iso(new Date());
  const rangeError = !from || !to ? "Wybierz obie daty." : to < from ? "Data „do” jest wcześniejsza niż „od”." : "";

  const download = async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ from, to, only_confirmed: String(onlyConfirmed) });
      if (beneficiary) query.set("beneficiary", beneficiary);
      const res = await fetch(`${API}/payments/export?${query}`, { headers: { "x-password": password } });
      if (res.status === 401) throw new Error("Błędne hasło. Wyloguj się i wpisz je ponownie.");
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(typeof body.detail === "string" ? body.detail : "Nie udało się przygotować pliku. Spróbuj ponownie.");
      }
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `wplaty_${from}_${to}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się przygotować pliku. Spróbuj ponownie.");
    } finally {
      setLoading(false);
    }
  };

  const fieldSx = { "& .MuiInputBase-root": { fontFamily: "Quicksand" } };

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontFamily: "Quicksand", fontWeight: "bold" }}>Eksport wpłat do Excela</DialogTitle>
      <DialogContent>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingTop: 8 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {PRESETS.map((p) => {
              const [pFrom, pTo] = p.range();
              return (
                <Chip
                  key={p.label}
                  label={p.label}
                  onClick={() => setRange([pFrom, pTo])}
                  color={pFrom === from && pTo === to ? "primary" : "default"}
                  sx={{ fontFamily: "Quicksand" }}
                />
              );
            })}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            <TextField
              id="export-from"
              type="date"
              label="Od (włącznie)"
              value={from}
              onChange={(e) => setRange([e.target.value, to])}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
              sx={{ flex: "1 1 180px", ...fieldSx }}
            />
            <TextField
              id="export-to"
              type="date"
              label="Do (włącznie)"
              value={to}
              onChange={(e) => setRange([from, e.target.value])}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from, max: today } }}
              sx={{ flex: "1 1 180px", ...fieldSx }}
            />
          </div>

          <TextField
            id="export-beneficiary"
            select
            label="Zbiórka"
            value={beneficiary}
            onChange={(e) => setBeneficiary(e.target.value)}
            slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            sx={fieldSx}
          >
            <MenuItem value="">Wszystkie</MenuItem>
            {beneficiaries.map((b) => (
              <MenuItem key={b} value={b}>
                {b}
              </MenuItem>
            ))}
          </TextField>

          <FormControlLabel
            control={
              <Checkbox id="export-confirmed" checked={onlyConfirmed} onChange={(e) => setOnlyConfirmed(e.target.checked)} />
            }
            label="Tylko potwierdzone wpłaty"
            sx={{ fontFamily: "Quicksand" }}
          />

          <p style={{ margin: 0, color: "#616161", fontSize: 14 }}>
            Plik zawiera dane osobowe darczyńców (adresy e-mail). Nie przesyłaj go dalej i usuń, gdy nie będzie
            potrzebny.
          </p>

          {(error || rangeError) && <Alert severity={error ? "error" : "warning"}>{error || rangeError}</Alert>}
        </div>
      </DialogContent>
      <DialogActions sx={{ padding: "0 24px 20px" }}>
        <Button onClick={onClose} disabled={loading} sx={{ fontFamily: "Quicksand" }}>
          Anuluj
        </Button>
        <Button
          variant="contained"
          onClick={download}
          disabled={loading || !!rangeError}
          sx={{ fontFamily: "Quicksand", fontWeight: "bold", backgroundColor: "#2383C5" }}
        >
          {loading ? "Przygotowuję plik…" : "Pobierz plik"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
