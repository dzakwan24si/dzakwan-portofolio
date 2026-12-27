export const DEFAULT_RESUME_URL = "/files/Resume_M_Dzakwan_Syafiq_Programmer.pdf";
export const DEFAULT_RESUME_NAME = "Resume_M_Dzakwan_Syafiq_Programmer.pdf";
export const RESUME_BUCKET = "portfolio-images";
export const RESUME_FOLDER = "resume";

/**
 * Fetch metadata and public URL of the active CV/Resume stored in Supabase Storage.
 * Falls back cleanly to the bundled static PDF in /public/files when none is uploaded.
 */
export async function getActiveResume(supabase) {
  const fallback = {
    url: DEFAULT_RESUME_URL,
    fileName: DEFAULT_RESUME_NAME,
    updatedAt: null,
    size: null,
    isCustom: false,
    path: null,
  };

  if (!supabase) return fallback;

  try {
    const { data, error } = await supabase.storage
      .from(RESUME_BUCKET)
      .list(RESUME_FOLDER, {
        limit: 20,
        sortBy: { column: "created_at", order: "desc" },
      });

    if (error || !data || data.length === 0) {
      return fallback;
    }

    const pdfFiles = data
      .filter(
        (item) =>
          item?.name &&
          !item.name.startsWith(".") &&
          item.name.toLowerCase().endsWith(".pdf")
      )
      .sort((a, b) => {
        const timeA = new Date(a.updated_at || a.created_at || 0).getTime();
        const timeB = new Date(b.updated_at || b.created_at || 0).getTime();
        return timeB - timeA;
      });

    if (pdfFiles.length === 0) {
      return fallback;
    }

    const latest = pdfFiles[0];
    const filePath = `${RESUME_FOLDER}/${latest.name}`;
    const {
      data: { publicUrl },
    } = supabase.storage.from(RESUME_BUCKET).getPublicUrl(filePath);

    return {
      url: publicUrl || DEFAULT_RESUME_URL,
      fileName: latest.name,
      updatedAt: latest.updated_at || latest.created_at || null,
      size: latest.metadata?.size ?? null,
      isCustom: true,
      path: filePath,
    };
  } catch (err) {
    console.error("Failed to resolve active resume:", err);
    return fallback;
  }
}

export async function getActiveResumeUrl(supabase) {
  const resume = await getActiveResume(supabase);
  return resume.url;
}
