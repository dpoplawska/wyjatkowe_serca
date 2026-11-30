import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from "react";
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  FormControlLabel,
  FormHelperText,
  IconButton,
  InputAdornment,
  Switch,
  TextField,
  Tooltip,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import DescriptionEditor from "./DescriptionEditor.tsx";
import { adminFetch } from "./adminApi.ts";
import { slugify, SLUG_PATTERN, RESERVED_SLUGS } from "./slugify.ts";
import { uploadImage } from "./uploadImage.ts";
import type { AdminBeneficiary } from "./types.ts";
import { BeneficiaryStory } from "../components/SpecialFundraiserBody.tsx";

const MAX_IMAGES = 12;
const MAX_DISORDERS = 10;

type Image = { path: string; url: string };

type Props = {
  password: string;
  // undefined: adding a new child
  initial?: AdminBeneficiary;
  all: AdminBeneficiary[];
  onSaved: (message: string) => void;
  onCancel: () => void;
};

const field = {
  "& .MuiOutlinedInput-root": { borderRadius: 3, fontFamily: "Quicksand", background: "#fff" },
  "& .MuiInputLabel-root": { fontFamily: "Quicksand" },
};

const label: CSSProperties = { fontWeight: 700, color: "#2E2E2E", marginBottom: 6, display: "block" };
const section: CSSProperties = { marginBottom: 22 };

export default function BeneficiaryForm({ password, initial, all, onSaved, onCancel }: Props) {
  const creating = !initial;
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.id ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  // WS number, editable only when adding; prefilled with the counter's next number.
  const [number, setNumber] = useState(initial ? String(initial.number) : "");
  const [numberTouched, setNumberTouched] = useState(false);
  const [disorder, setDisorder] = useState<string[]>(initial?.disorder ?? []);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [images, setImages] = useState<Image[]>(
    (initial?.images ?? []).map((path, i) => ({ path, url: initial!.sectionsImageUrl[i] })),
  );
  const [afterHeartTransplant, setAfterHeartTransplant] = useState(!!initial?.afterHeartTransplant);
  const [angel, setAngel] = useState(!!initial?.angel);
  const [published, setPublished] = useState(initial?.published ?? false);

  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const touch = () => setDirty(true);

  useEffect(() => {
    if (!creating) return;
    let alive = true;
    const fallback = String(Math.max(0, ...all.map((b) => b.number)) + 1);
    adminFetch<{ next: number }>(password, "/admin/beneficiaries/next-number")
      .then((r) => String(r.next))
      .catch(() => fallback)
      .then((next) => {
        if (alive) setNumber((current) => (numberTouched || current ? current : next));
      });
    return () => {
      alive = false;
    };
    // Only on opening the form; later edits are the admin's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving the page with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const disorderOptions = useMemo(() => {
    const seen = new Map<string, string>();
    all.flatMap((b) => b.disorder).forEach((d) => {
      const key = d.trim().toLowerCase();
      if (key && !seen.has(key)) seen.set(key, d.trim());
    });
    return [...seen.values()].sort((a, b) => a.localeCompare(b, "pl"));
  }, [all]);

  const errors = {
    name: name.trim().length < 2 ? "Wpisz imię i nazwisko" : "",
    slug: !creating
      ? ""
      : !SLUG_PATTERN.test(slug) || slug.length < 3
        ? "Tylko małe litery bez polskich znaków, cyfry i _ (min. 3 znaki)"
        : RESERVED_SLUGS.includes(slug)
          ? "Ten adres jest zarezerwowany"
          : all.some((b) => b.id === slug)
            ? "Podopieczny z takim adresem już istnieje"
            : "",
    number: !creating
      ? ""
      : !/^\d{1,4}$/.test(number) || Number(number) < 1
        ? "Wpisz numer od 1 do 9999"
        : all.some((b) => b.number === Number(number))
          ? `Numer WS${Number(number)} ma już ${all.find((b) => b.number === Number(number))!.name}`
          : "",
    description: description.replace(/<[^>]*>|&nbsp;|\s/g, "") ? "" : "Opis nie może być pusty",
    images: images.length === 0 ? "Dodaj co najmniej jedno zdjęcie" : "",
  };
  const valid = !Object.values(errors).some(Boolean);

  const changeName = (v: string) => {
    setName(v);
    if (creating && !slugTouched) setSlug(slugify(v));
    touch();
  };

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setUploadError("");
    if (creating && errors.slug) {
      setUploadError("Najpierw wpisz imię i poprawny adres zbiórki, zdjęcia trafią do jego folderu.");
      return;
    }
    const room = MAX_IMAGES - images.length;
    if (list.length > room) {
      setUploadError(`Można dodać najwyżej ${MAX_IMAGES} zdjęć.`);
      list.splice(room);
    }
    setUploading((n) => n + list.length);
    touch();
    for (const file of list) {
      try {
        const { path, previewUrl } = await uploadImage(password, slug, file);
        setImages((prev) => [...prev, { path, url: previewUrl }]);
      } catch (e) {
        setUploadError(`${file.name}: ${(e as Error).message}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    setImages((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    touch();
  };

  const remove = (i: number) => {
    setImages((prev) => prev.filter((_, j) => j !== i));
    touch();
  };

  const onDropFiles = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (dragIndex === null && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  };

  const save = async () => {
    setSubmitted(true);
    setSaveError("");
    if (!valid || uploading) return;
    setSaving(true);
    const body = {
      name: name.trim(),
      disorder,
      description,
      images: images.map((i) => i.path),
      afterHeartTransplant,
      angel,
      published,
    };
    try {
      if (creating) {
        const res = await adminFetch<{ transferTitle: string }>(password, "/admin/beneficiaries", {
          method: "POST",
          body: JSON.stringify({ ...body, id: slug, number: Number(number) }),
        });
        setDirty(false);
        onSaved(
          `Zapisano. Tytuł przelewu: „${res.transferTitle}”. ` +
            (published ? "Strona pokaże zmiany w ciągu minuty." : "Podopieczny jest ukryty, dopóki nie włączysz „Widoczny na stronie”."),
        );
      } else {
        await adminFetch(password, `/admin/beneficiaries/${initial!.id}`, { method: "PUT", body: JSON.stringify(body) });
        setDirty(false);
        onSaved("Zapisano. Strona pokaże zmiany w ciągu minuty.");
      }
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    if (dirty && !window.confirm("Masz niezapisane zmiany. Na pewno wyjść bez zapisywania?")) return;
    onCancel();
  };

  const show = (key: keyof typeof errors) => (submitted ? errors[key] : "");

  return (
    <div style={{ maxWidth: 860, textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <h3 style={{ margin: 0, fontFamily: "Quicksand", fontWeight: 700 }}>
          {creating ? "Nowy podopieczny" : initial!.name}
        </h3>
        {!creating && (
          <span style={{ color: "#616161" }}>
            Tytuł przelewu: <b>{initial!.transferTitle || "(brak, aniołek)"}</b>
          </span>
        )}
        {!creating && initial!.published && (
          <a href={`/zbiorka/${initial!.id}`} target="_blank" rel="noopener noreferrer" style={{ color: "#2383C5", fontWeight: 700 }}>
            Otwórz stronę zbiórki
          </a>
        )}
      </div>

      <div style={section}>
        <TextField
          label="Imię i nazwisko"
          required
          fullWidth
          value={name}
          onChange={(e) => changeName(e.target.value)}
          error={!!show("name")}
          helperText={
            show("name") ||
            (creating
              ? `Tytuł przelewu: „WS${number || "…"} - ${name.trim() || "Imię Nazwisko"}”. Nadaje się przy pierwszym zapisie i potem się nie zmienia.`
              : "Zmiana imienia nie zmienia tytułu przelewu.")
          }
          sx={field}
        />
      </div>

      {creating && (
        <div style={section}>
          <TextField
            id="beneficiary-number"
            label="Numer podopiecznego"
            required
            value={number}
            onChange={(e) => {
              setNumber(e.target.value.replace(/\D/g, "").slice(0, 4));
              setNumberTouched(true);
              touch();
            }}
            error={(submitted || !!number) && !!errors.number}
            helperText={
              ((submitted || number) && errors.number) ||
              "Domyślnie kolejny wolny numer. Możesz wpisać inny, jeśli nikt go nie ma. Po zapisaniu nie można go zmienić."
            }
            slotProps={{
              input: { startAdornment: <InputAdornment position="start">WS</InputAdornment> },
              htmlInput: { inputMode: "numeric" },
            }}
            fullWidth
            // Narrow input, full-width helper text underneath.
            sx={{ ...field, "& .MuiOutlinedInput-root": { ...field["& .MuiOutlinedInput-root"], maxWidth: 260 } }}
          />
        </div>
      )}

      <div style={section}>
        <TextField
          label="Adres zbiórki"
          required
          fullWidth
          value={slug}
          disabled={!creating}
          onChange={(e) => {
            setSlug(e.target.value.toLowerCase());
            setSlugTouched(true);
            touch();
          }}
          error={creating && !!slug && !!errors.slug}
          helperText={
            (creating && slug && errors.slug) ||
            (creating ? "Podpowiadany z imienia. Po zapisaniu nie można go zmienić." : "Adresu nie można zmienić, bo linki do zbiórki są już udostępnione.")
          }
          slotProps={{
            input: { startAdornment: <InputAdornment position="start">wyjatkoweserca.pl/zbiorka/</InputAdornment> },
          }}
          sx={field}
        />
      </div>

      <div style={section}>
        <Autocomplete
          multiple
          freeSolo
          options={disorderOptions}
          value={disorder}
          onChange={(_, v) => {
            const seen = new Set<string>();
            const clean = (v as string[])
              .map((d) => d.trim())
              .filter((d) => d && !seen.has(d.toLowerCase()) && seen.add(d.toLowerCase()));
            setDisorder(clean.slice(0, MAX_DISORDERS));
            touch();
          }}
          renderValue={(value, getItemProps) =>
            value.map((option, index) => {
              const { key, ...itemProps } = getItemProps({ index });
              return <Chip key={key} label={option} size="small" {...itemProps} />;
            })
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Schorzenia"
              placeholder={disorder.length < MAX_DISORDERS ? "Wybierz z listy albo wpisz i naciśnij Enter" : ""}
              helperText={`Pokazywane pod imieniem i używane w filtrze na stronie /podopieczni (max ${MAX_DISORDERS}).`}
              sx={field}
            />
          )}
        />
      </div>

      <div style={section}>
        <span style={label}>Opis *</span>
        <DescriptionEditor
          value={description}
          onChange={(html) => {
            setDescription(html);
            touch();
          }}
          error={!!show("description")}
        />
        <FormHelperText error={!!show("description")} sx={{ mx: "14px" }}>
          {show("description") || "Historia dziecka. Pogrubienie, kursywa, lista i link; inne formatowanie zostanie usunięte."}
        </FormHelperText>
      </div>

      <div style={section}>
        <span style={label}>Zdjęcia *</span>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (dragIndex === null) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDropFiles}
          onClick={() => fileInput.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInput.current?.click()}
          style={{
            border: `2px dashed ${dragOver ? "#2383C5" : show("images") ? "#d32f2f" : "#bdbdbd"}`,
            background: dragOver ? "rgba(35,131,197,0.06)" : "#fafafa",
            borderRadius: 12,
            padding: "22px 16px",
            textAlign: "center",
            color: "#616161",
            cursor: "pointer",
          }}
        >
          <AddPhotoAlternateOutlinedIcon style={{ fontSize: 36, color: "#2383C5" }} />
          <div style={{ fontWeight: 700, color: "#2E2E2E" }}>Przeciągnij zdjęcia tutaj albo kliknij, aby wybrać</div>
          <div style={{ fontSize: 13 }}>JPG, PNG lub WEBP. Zdjęcia są automatycznie zmniejszane przed wysłaniem.</div>
          {uploading > 0 && (
            <div style={{ marginTop: 8, display: "inline-flex", alignItems: "center", gap: 8 }}>
              <CircularProgress size={16} /> Wysyłanie ({uploading})…
            </div>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        {uploadError && (
          <Alert severity="error" sx={{ mt: 1 }} onClose={() => setUploadError("")}>
            {uploadError}
          </Alert>
        )}
        {show("images") && <FormHelperText error sx={{ mx: "14px" }}>{show("images")}</FormHelperText>}

        {images.length > 0 && (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12 }}>
              {images.map((img, i) => (
                <div
                  key={img.path}
                  draggable
                  onDragStart={() => setDragIndex(i)}
                  onDragEnd={() => setDragIndex(null)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragIndex !== null) move(dragIndex, i);
                    setDragIndex(null);
                  }}
                  style={{
                    width: 132,
                    border: i === 0 ? "2px solid #2383C5" : "1px solid #ddd",
                    borderRadius: 12,
                    overflow: "hidden",
                    background: "#fff",
                    opacity: dragIndex === i ? 0.4 : 1,
                    cursor: "grab",
                  }}
                >
                  <div style={{ position: "relative", paddingTop: "125%", background: "#f4f4f4" }}>
                    <img
                      src={img.url}
                      alt={`Zdjęcie ${i + 1}`}
                      draggable={false}
                      style={{
                        position: "absolute",
                        inset: 0,
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        filter: angel ? "grayscale(100%)" : undefined,
                      }}
                    />
                    {i === 0 && (
                      <span
                        style={{
                          position: "absolute",
                          top: 6,
                          left: 6,
                          background: "#2383C5",
                          color: "#fff",
                          fontSize: 11,
                          fontWeight: 700,
                          borderRadius: 6,
                          padding: "2px 6px",
                        }}
                      >
                        Na karcie
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: 2 }}>
                    <Tooltip title="W lewo">
                      <span>
                        <IconButton size="small" aria-label="Przesuń w lewo" disabled={i === 0} onClick={() => move(i, i - 1)}>
                          <ArrowBackIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Usuń">
                      <IconButton size="small" aria-label="Usuń zdjęcie" onClick={() => remove(i)} sx={{ color: "#EC1A3B" }}>
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="W prawo">
                      <span>
                        <IconButton
                          size="small"
                          aria-label="Przesuń w prawo"
                          disabled={i === images.length - 1}
                          onClick={() => move(i, i + 1)}
                        >
                          <ArrowForwardIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
            <FormHelperText sx={{ mx: "14px" }}>
              Pierwsze zdjęcie trafia na kartę na stronie /podopieczni. Kolejność zmienisz strzałkami albo przeciągając.
            </FormHelperText>
          </>
        )}
      </div>

      <div style={{ ...section, display: "flex", flexDirection: "column", gap: 4 }}>
        <FormControlLabel
          control={
            <Checkbox
              checked={afterHeartTransplant}
              onChange={(e) => {
                setAfterHeartTransplant(e.target.checked);
                touch();
              }}
            />
          }
          label="Po transplantacji serca"
        />
        <div>
          <FormControlLabel
            control={
              <Checkbox
                checked={angel}
                onChange={(e) => {
                  setAngel(e.target.checked);
                  touch();
                }}
              />
            }
            label="Aniołek"
          />
          <FormHelperText sx={{ mt: -1, ml: 4 }}>
            Przenosi dziecko do sekcji pamięci: zdjęcie w odcieniach szarości.
          </FormHelperText>
        </div>
        <div style={{ marginTop: 8 }}>
          <FormControlLabel
            control={
              <Switch
                checked={published}
                onChange={(e) => {
                  setPublished(e.target.checked);
                  touch();
                }}
              />
            }
            label={<b>Widoczny na stronie</b>}
          />
          <FormHelperText sx={{ mt: -1, ml: 6 }}>
            Wyłączony: szkic, którego nie widać na stronie. Publikuj tylko za pisemną zgodą rodziców.
          </FormHelperText>
        </div>
      </div>

      {saveError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {saveError}
        </Alert>
      )}
      {submitted && !valid && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Uzupełnij zaznaczone pola.
        </Alert>
      )}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Button
          variant="contained"
          onClick={save}
          disabled={saving || uploading > 0}
          sx={{ borderRadius: 3, fontFamily: "Quicksand", fontWeight: 700, textTransform: "none", px: 3 }}
        >
          {saving ? "Zapisywanie…" : uploading > 0 ? "Czekam na zdjęcia…" : "Zapisz"}
        </Button>
        <Button
          variant="outlined"
          onClick={() => setPreview(true)}
          disabled={!images.length}
          sx={{ borderRadius: 3, fontFamily: "Quicksand", fontWeight: 700, textTransform: "none" }}
        >
          Podgląd
        </Button>
        <Button onClick={cancel} sx={{ borderRadius: 3, fontFamily: "Quicksand", textTransform: "none", color: "#616161" }}>
          Anuluj
        </Button>
      </div>

      <Dialog open={preview} onClose={() => setPreview(false)} maxWidth="md" fullWidth>
        <DialogContent>
          <PreviewNote />
          <BeneficiaryStory
            beneficiary={{
              id: slug,
              name: name.trim() || "Imię i nazwisko",
              disorder,
              description,
              sectionsImageUrl: images.map((i) => i.url),
              moreInfoLink: `/zbiorka/${slug}`,
              angel,
              afterHeartTransplant,
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreview(false)}>Zamknij</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}

function PreviewNote() {
  return (
    <Alert severity="info" sx={{ mb: 2 }}>
      Tak będzie wyglądać strona zbiórki. Opis zostanie jeszcze oczyszczony z niedozwolonego formatowania przy zapisie.
    </Alert>
  );
}
