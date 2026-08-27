import { useEffect, useState } from "react";

const PLACEHOLDER = "/projects/placeholder.svg";

/** Image that quietly falls back to a branded placeholder when the file isn't in /public yet. */
export function ProjectImage({
  src,
  alt,
  className,
  loading = "lazy",
}: {
  src: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [current, setCurrent] = useState(src);

  useEffect(() => setCurrent(src), [src]);

  return (
    <img
      src={current}
      alt={alt}
      loading={loading}
      onError={() => setCurrent(PLACEHOLDER)}
      className={className}
    />
  );
}
