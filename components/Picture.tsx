import Image, { type ImageProps } from "next/image";

/** The seven objects come in all sizes from Next. What an admin uploads is small already and is shown as it is. */
export const Picture = (props: Omit<ImageProps, "src"> & { src: string }) => <Image {...props} unoptimized={props.src.startsWith("/pictures/")} />;
