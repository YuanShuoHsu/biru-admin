"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { startTransition, useEffect, useState } from "react";

import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";

import type { TextFieldProps } from "@mui/material";
import { Badge, Stack, Tab, Tabs, TextField } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  gap: theme.spacing(2),
}));

const StyledBadge = styled(Badge)(({ theme }) => ({
  "& .MuiBadge-badge": {
    right: theme.spacing(-1.25),
    top: theme.spacing(0.5),
  },
}));

interface LocalizedTextFieldsProps {
  fields: (lang: Locale) => TextFieldProps[];
  footer?: (lang: Locale) => ReactNode;
}

const LocalizedTextFields = ({ fields, footer }: LocalizedTextFieldsProps) => {
  const [activeLocale, setActiveLocale] = useState<Locale>(
    routing.defaultLocale,
  );

  const tCommon = useTranslations("common");

  const isComplete = (lang: Locale) => {
    const required = fields(lang).filter(({ required }) => required);

    return (
      required.length > 0 &&
      required.every(({ value }) => !!String(value || "").trim())
    );
  };

  const isError = (lang: Locale) => fields(lang).some(({ error }) => error);

  const firstErrorLocale = routing.locales.find(isError);

  useEffect(() => {
    if (firstErrorLocale)
      startTransition(() => setActiveLocale(firstErrorLocale));
  }, [firstErrorLocale]);

  return (
    <StyledStack>
      <Tabs
        aria-label={tCommon("language")}
        onChange={(_event, value: Locale) => setActiveLocale(value)}
        scrollButtons="auto"
        value={activeLocale}
        variant="scrollable"
      >
        {routing.locales.map((lang) => {
          const error = isError(lang);
          const complete = isComplete(lang);

          return (
            <Tab
              key={lang}
              label={
                <StyledBadge
                  color={error ? "error" : "primary"}
                  invisible={!error && !complete}
                  variant="dot"
                >
                  {tCommon(`locales.${lang}`)}
                </StyledBadge>
              }
              value={lang}
            />
          );
        })}
      </Tabs>
      {fields(activeLocale).map((props, index) => (
        <TextField key={index} {...props} />
      ))}
      {footer?.(activeLocale)}
    </StyledStack>
  );
};

export default LocalizedTextFields;
