import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

interface MyOpenShiftsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const MyOpenShiftsPage = async ({
  params,
  searchParams,
}: MyOpenShiftsPageProps) => {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  const redirectParams = new URLSearchParams();

  for (const [key, value] of Object.entries(query))
    for (const item of [value ?? []].flat()) redirectParams.append(key, item);

  redirect({
    href: `/attendance/mine/shifts?${redirectParams.toString()}`,
    locale,
  });
};

export default MyOpenShiftsPage;
