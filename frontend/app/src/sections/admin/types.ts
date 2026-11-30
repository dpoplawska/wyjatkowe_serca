import type { Beneficiary } from "../components/beneficiaries/types.ts";

// GET /admin/beneficiaries: the public shape plus bucket paths and visibility.
export type AdminBeneficiary = Beneficiary & {
  number: number;
  transferTitle: string;
  images: string[];
  published: boolean;
};
