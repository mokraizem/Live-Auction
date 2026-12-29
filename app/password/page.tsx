import type { Metadata } from "next";
import { NewPassword } from "./NewPassword.tsx";

export const metadata: Metadata = { title: "New password, Going Twice", referrer: "no-referrer", robots: { index: false } };

export default () => <NewPassword />;
