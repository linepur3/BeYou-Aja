export default function ProductGlyph({ category, image }: { category: string; image?: string }) {
  const mark = category === "Hoodie" ? "H" : category === "Kemeja" ? "K" : category === "Jaket" ? "J" : category === "Aksesori" ? "A" : "T";
  return <div className={"product-glyph glyph-" + category.toLowerCase()} aria-hidden="true">
    {image ? <img src={image} alt="" /> : <span>{mark}</span>}
  </div>;
}
