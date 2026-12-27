import { AirplaneTiltIcon, CameraIcon, CarProfileIcon, LampIcon, RadioIcon, type Icon } from "@phosphor-icons/react";

export type Kind = "camera" | "radio" | "lamp" | "toy" | "flight";

export const kinds: Record<Kind, { name: string; icon: Icon }> = {
  camera: { name: "Cameras", icon: CameraIcon },
  radio: { name: "Radios", icon: RadioIcon },
  lamp: { name: "Lamps", icon: LampIcon },
  toy: { name: "Toys", icon: CarProfileIcon },
  flight: { name: "Flying gear", icon: AirplaneTiltIcon },
};
