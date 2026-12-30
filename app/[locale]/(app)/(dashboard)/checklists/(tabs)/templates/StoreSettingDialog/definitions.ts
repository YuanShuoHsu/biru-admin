import * as z from "zod";

import { useChecklistItemsSchema } from "../ChecklistTemplateDialog/definitions";

export const useStoreSettingFormSchema = () => {
  const itemsSchema = useChecklistItemsSchema();

  return z.object({
    enabled: z.boolean(),
    includedItemIds: z.array(z.string()),
    items: itemsSchema,
  });
};

export type StoreSettingForm = z.infer<
  ReturnType<typeof useStoreSettingFormSchema>
>;
