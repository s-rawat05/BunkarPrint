import { Suspense } from "react";

import { RegisterWizard } from "@/components/console/register-wizard";

export const instant = false;

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      <RegisterWizard />
    </Suspense>
  );
}
