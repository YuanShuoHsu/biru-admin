import * as z from "zod";

export const driveThruFormSchema = z.object({
  driveThruEnabled: z.boolean(),
});

export type UpdateDriveThruForm = z.infer<typeof driveThruFormSchema>;
