import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { adminFetch, WRONG_PASSWORD } from "./adminApi.ts";
import BeneficiaryForm from "./BeneficiaryForm.tsx";
import type { AdminBeneficiary } from "./types.ts";
import { BeneficiaryStory } from "../components/SpecialFundraiserBody.tsx";
import { resetBeneficiariesCache } from "../../app/useBeneficiaries.ts";

// "Podopieczni" tab of /admin. Lazy-loaded from Admin.tsx so the Tiptap
// editor is not part of the public bundle.

type Editing = { mode: "list" } | { mode: "create" } | { mode: "edit"; beneficiary: AdminBeneficiary };

const button = { borderRadius: 3, fontFamily: "Quicksand", fontWeight: 700, textTransform: "none" } as const;

export default function BeneficiariesTab({ password }: { password: string }) {
  const [list, setList] = useState<AdminBeneficiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Editing>({ mode: "list" });
  const [preview, setPreview] = useState<AdminBeneficiary | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setList(await adminFetch<AdminBeneficiary[]>(password, "/admin/beneficiaries"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [password]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (editing.mode !== "list") window.scrollTo(0, 0);
  }, [editing.mode]);

  if (editing.mode !== "list") {
    return (
      <BeneficiaryForm
        key={editing.mode === "edit" ? editing.beneficiary.id : "new"}
        password={password}
        initial={editing.mode === "edit" ? editing.beneficiary : undefined}
        all={list}
        onCancel={() => setEditing({ mode: "list" })}
        onSaved={(message) => {
          resetBeneficiariesCache();
          setNotice(message);
          setEditing({ mode: "list" });
          load();
        }}
      />
    );
  }

  if (error) {
    return (
      <Alert severity="error" action={error === WRONG_PASSWORD ? undefined : <Button onClick={load}>Spróbuj ponownie</Button>}>
        {error}
      </Alert>
    );
  }

  return (
    <div style={{ textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => { setNotice(""); setEditing({ mode: "create" }); }} sx={button}>
          Dodaj podopiecznego
        </Button>
        <span style={{ color: "#616161" }}>
          {loading ? "Wczytywanie…" : `${list.length} podopiecznych, ${list.filter((b) => b.published).length} widocznych na stronie`}
        </span>
      </div>

      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}

      {loading && !list.length ? (
        <div style={{ padding: 32, textAlign: "center" }}>
          <CircularProgress size={28} />
        </div>
      ) : !list.length ? (
        <p style={{ color: "#616161" }}>Nie ma jeszcze żadnych podopiecznych.</p>
      ) : (
        <div className="admin-beneficiaries-table-wrap">
          <table className="admin-beneficiaries-table">
            <thead>
              <tr>
                <th>Zdjęcie</th>
                <th>Nr</th>
                <th>Imię i nazwisko</th>
                <th>Status</th>
                <th>Tytuł przelewu</th>
                <th aria-label="Akcje" />
              </tr>
            </thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td data-label="Zdjęcie">
                    <img
                      src={b.sectionsImageUrl[0]}
                      alt=""
                      style={{
                        width: 48,
                        height: 60,
                        objectFit: "cover",
                        borderRadius: 8,
                        background: "#f4f4f4",
                        filter: b.angel ? "grayscale(100%)" : undefined,
                        display: "block",
                      }}
                    />
                  </td>
                  <td data-label="Nr">WS{b.number}</td>
                  <td data-label="Imię i nazwisko">
                    <b>{b.name}</b>
                    <div style={{ color: "#9a9a9a", fontSize: 13 }}>/zbiorka/{b.id}</div>
                  </td>
                  <td data-label="Status">
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {b.published ? (
                        <Chip size="small" label="Opublikowany" color="success" variant="outlined" />
                      ) : (
                        <Chip size="small" label="Szkic" variant="outlined" />
                      )}
                      {b.angel && <Chip size="small" label="Aniołek" />}
                    </div>
                  </td>
                  <td data-label="Tytuł przelewu" style={{ color: "#616161" }}>{b.transferTitle || "—"}</td>
                  <td className="admin-beneficiaries-actions" data-label="Akcje">
                    <div>
                      <Button size="small" variant="outlined" onClick={() => { setNotice(""); setEditing({ mode: "edit", beneficiary: b }); }} sx={button}>
                        Edytuj
                      </Button>
                      {b.published ? (
                        <Button size="small" href={`/zbiorka/${b.id}`} target="_blank" rel="noopener" sx={button}>
                          Podgląd
                        </Button>
                      ) : (
                        // Drafts are not served by GET /beneficiaries, so the public page would say "Brak takiego podopiecznego".
                        <Button size="small" onClick={() => setPreview(b)} sx={button}>
                          Podgląd
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!preview} onClose={() => setPreview(null)} maxWidth="md" fullWidth>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Szkic: tak będzie wyglądać strona /zbiorka/{preview?.id} po włączeniu „Widoczny na stronie”.
          </Alert>
          {preview && <BeneficiaryStory beneficiary={preview} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreview(null)}>Zamknij</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
