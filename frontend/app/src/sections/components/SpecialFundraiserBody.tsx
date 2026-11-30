import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import Carousel from "react-bootstrap/esm/Carousel";
import { Skeleton } from "@mui/material";
import { useBeneficiaries } from "../../app/useBeneficiaries.ts";
import type { Beneficiary } from "./beneficiaries/types.ts";

type BeneficiaryProps = {
  beneficiary: string | undefined;
};

const centered = { textAlign: "center" as const, padding: "48px 16px", color: "#616161" };

// The child's story as shown on /zbiorka/:id; also the preview in the /admin panel.
export function BeneficiaryStory({ beneficiary }: { beneficiary: Beneficiary }) {
  const [index, setIndex] = useState<number>(0);
  const imageUrls = Array.isArray(beneficiary.sectionsImageUrl) ? beneficiary.sectionsImageUrl : [];

  return (
    <>
      <h1 className="header" style={{ display: "flex", justifyContent: "center" }}>
        {beneficiary.name}
      </h1>
      <div className="sub-highlight">{beneficiary.disorder.join(", ")}</div>

      <div style={{ padding: "10px", marginTop: "5px", marginBottom: "20px" }} className="logo">
        <div
          className="container"
          style={{ display: "flex", justifyContent: "center", alignContent: "center" }}
        >
          {imageUrls.length > 1 ? (
            <Carousel activeIndex={index} onSelect={(i: number) => setIndex(i)}>
              {imageUrls.map((url, idx) => (
                <Carousel.Item key={url}>
                  <img
                    className="d-block w-100"
                    src={url}
                    alt={`Zdjęcie przedstawiające ${beneficiary.name} ${idx + 1}`}
                    style={{ borderRadius: "15%", maxWidth: "500px" }}
                  />
                </Carousel.Item>
              ))}
            </Carousel>
          ) : imageUrls.length === 1 ? (
            <img
              src={imageUrls[0]}
              alt={`Zdjęcie przedstawiające ${beneficiary.name}`}
              width="500px"
              style={{ borderRadius: "15%" }}
            />
          ) : null}
        </div>
      </div>
      <section className="content" style={{ padding: "10px" }}>
        {/* Sanitized on the backend (nh3): only p, br, b, strong, i, em, u, ul, ol, li, a[href]. */}
        <div dangerouslySetInnerHTML={{ __html: beneficiary.description }} />
      </section>
    </>
  );
}

const SpecialFundraiserBody = ({ beneficiary }: BeneficiaryProps) => {
  const navigate = useNavigate();
  const { data, loading, error } = useBeneficiaries();
  const selectedBeneficiary = data.find((b) => b.id === beneficiary);

  if (loading) {
    return (
      <div aria-busy="true" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <Skeleton variant="text" width={320} height={64} />
        <Skeleton variant="text" width={240} />
        <Skeleton variant="rounded" width="min(500px, 90%)" height={420} sx={{ borderRadius: "15%" }} />
        <Skeleton variant="text" width="90%" />
        <Skeleton variant="text" width="90%" />
        <Skeleton variant="text" width="70%" />
      </div>
    );
  }

  if (error) {
    return (
      <div style={centered}>
        <p className="highlight" style={{ fontSize: 22 }}>
          Nie udało się wczytać zbiórki. Odśwież stronę.
        </p>
      </div>
    );
  }

  if (!selectedBeneficiary) {
    return (
      <div style={centered}>
        <p className="highlight" style={{ fontSize: 22, marginBottom: 8 }}>
          Brak takiego podopiecznego
        </p>
        <p>
          <Link to="/podopieczni" style={{ color: "#2383C5", fontWeight: 700 }}>
            Zobacz wszystkich podopiecznych
          </Link>
        </p>
      </div>
    );
  }

  return (
    <>
      <BeneficiaryStory beneficiary={selectedBeneficiary} />
      <div style={{ display: "flex", justifyContent: "right" }}>
        <button onClick={() => navigate("/podopieczni")} style={{ fontSize: "16px" }}>
          Wszyscy podopieczni
        </button>
      </div>
    </>
  );
};

export default SpecialFundraiserBody;
