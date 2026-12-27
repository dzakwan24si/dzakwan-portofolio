import { createClient } from "@/utils/supabase/server";
import { getActiveResume } from "@/utils/supabase/resume";
import ResumeManagerClient from "./ResumeManagerClient";

export const metadata = {
  title: "Kelola CV / Resume | Admin CMS",
};

export default async function AdminResumePage() {
  const supabase = await createClient();
  const activeResume = await getActiveResume(supabase);

  return <ResumeManagerClient initialResume={activeResume} />;
}
