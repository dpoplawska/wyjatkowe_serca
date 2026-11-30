import { useCallback, useEffect, useState, type CSSProperties } from "react";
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

const th: CSSProperties = {
  padding: "8px 12px",
  background: "#f3f4f6",
  color: "#2E2E2E",
  fontWeight: 600,
  whiteSpace: "nowrap",
  textAlign: "left",
};
const td: CSSProperties = { padding: "8px 12px", textAlign: "left", borderTop: "1px solid #eee", verticalAlign: "middle" };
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
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,0.08)" }}>
            <thead>
              <tr>
                <th style={th}>Zdjęcie</th>
                <th style={th}>Nr</th>
                <th style={th}>Imię i nazwisko</th>
                <th style={th}>Status</th>
                <th style={th}>Tytuł przelewu</th>
                <th style={th} />
              </tr>
            </thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td style={td}>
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
                  <td style={{ ...td, whiteSpace: "nowrap" }}>WS{b.number}</td>
                  <td style={td}>
                    <b>{b.name}</b>
                    <div style={{ color: "#9a9a9a", fontSize: 13 }}>/zbiorka/{b.id}</div>
                  </td>
                  <td style={td}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {b.published ? (
                        <Chip size="small" label="Opublikowany" color="success" variant="outlined" />
                      ) : (
                        <Chip size="small" label="Szkic" variant="outlined" />
                      )}
                      {b.angel && <Chip size="small" label="Aniołek" />}
                    </div>
                  </td>
                  <td style={{ ...td, color: "#616161" }}>{b.transferTitle || "—"}</td>
                  <td style={{ ...td, whiteSpace: "nowrap", textAlign: "right" }}>
                    <Button size="small" variant="outlined" onClick={() => { setNotice(""); setEditing({ mode: "edit", beneficiary: b }); }} sx={button}>
                      Edytuj
                    </Button>{" "}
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
