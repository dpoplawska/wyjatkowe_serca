// Shape returned by GET /beneficiaries (backend/app/beneficiaries.py, _to_public).
export type Beneficiary = {
  id: string;
  number?: number;
  name: string;
  disorder: string[];
  sectionsImageUrl: string[];
  moreInfoLink: string;
  transferTitle?: string;
  description: string;
  afterHeartTransplant?: boolean;
  angel?: boolean;
};
