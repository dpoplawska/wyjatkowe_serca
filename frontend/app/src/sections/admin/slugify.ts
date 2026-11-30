// slugify("Julian Król") === "julian_krol". "ł" has no NFD decomposition, hence the explicit swap.
export const slugify = (name: string) =>
  name
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60)
    .replace(/_+$/, "");

export const SLUG_PATTERN = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
export const RESERVED_SLUGS = ["fundacja"];
