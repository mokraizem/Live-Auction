import Image from "next/image";
import type { Bidder } from "../lib/messages.ts";

/** Someone's photo, or their paddle number until they have one. The size and shape come from around it. */
export const Face = ({ who: { photo, paddle } }: { who: Pick<Bidder, "photo" | "paddle"> }) =>
  photo ? <Image src={`/pictures/${photo}`} alt="" width={256} height={256} unoptimized draggable={false} style={{ width: "100%", height: "100%", borderRadius: "inherit", objectFit: "cover" }} /> : paddle;
