"use client";

import { useTransition } from "react";
import { forgetDeviceData } from "@/client/account/forget-device-data";
import { Button } from "@/ui/Button";
import { signOut } from "./sign-out-action";

export function SignOutButton() {
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      block
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          await forgetDeviceData();
          await signOut();
        })
      }
    >
      Cerrar sesión
    </Button>
  );
}
