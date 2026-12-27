import { render, type RenderOptions } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";

import { MESSAGES } from "@/lib/i18n";

/** Render with the real English (or Hindi) messages. */
export function renderWithIntl(ui: ReactElement, locale: "en" | "hi" = "en", options?: RenderOptions) {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="Asia/Kolkata">
      {ui}
    </NextIntlClientProvider>,
    options,
  );
}
