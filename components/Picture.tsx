import Image, { type ImageProps } from "next/image";

/** What an admin uploads is small already and is never resized. */
export const Picture = (props: Omit<ImageProps, "src"> & { src: string }) => <Image {...props} unoptimized={props.src.startsWith("/pictures/")} />;
