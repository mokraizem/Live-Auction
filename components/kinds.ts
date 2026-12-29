import { AirplaneTiltIcon, CameraIcon, CarProfileIcon, LampIcon, PackageIcon, RadioIcon, type Icon } from "@phosphor-icons/react";
import type { Kind } from "../lib/messages.ts";

export const kinds: Record<Kind, { name: string; icon: Icon }> = {
  camera: { name: "Cameras", icon: CameraIcon },
  radio: { name: "Radios", icon: RadioIcon },
  lamp: { name: "Lamps", icon: LampIcon },
  toy: { name: "Toys", icon: CarProfileIcon },
  other: { name: "Other things", icon: PackageIcon },
  flight: { name: "Flying gear", icon: AirplaneTiltIcon },
};
