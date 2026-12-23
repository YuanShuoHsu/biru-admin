import { useTranslations } from "next-intl";
import * as z from "zod";

import type { ImportRowResult } from "@/types/inventory";

type ImportPreview =
  | { status: "pending" }
  | { message: string; status: "failed" }
  | { rows: ImportRowResult[]; status: "ready" };

export const useImportCsvFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      file: z.instanceof(File, { error: tValidation("importFile.required") }),
      preview: z.custom<ImportPreview>(),
    })
    .superRefine(({ preview }, ctx) => {
      const addFileIssue = (message: string) =>
        ctx.addIssue({ code: "custom", message, path: ["file"] });

      if (preview.status === "pending")
        return addFileIssue(tValidation("importFile.pending"));

      if (preview.status === "failed") return addFileIssue(preview.message);

      if (!preview.rows.length)
        return addFileIssue(tValidation("importFile.empty"));

      if (preview.rows.some(({ action }) => action === "error"))
        addFileIssue(tValidation("importFile.hasErrors"));
    });
};

export type ImportCsvForm = z.infer<ReturnType<typeof useImportCsvFormSchema>>;
